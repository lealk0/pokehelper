package io.github.lealk0.pokehelper.demo;

import java.io.*;
import java.util.Arrays;
import java.util.zip.GZIPInputStream;
import org.opencv.core.*;
import org.opencv.imgproc.Imgproc;

/** Match the spatial layout of flat patches under a shared RGB shift and contrast.
 * Only a short list of compatible color pairs gets a geometric check. Single worker. */
final class SpritePatterns {
    private static final int LIMIT=352, TOP=32;
    private static final class Pattern {
        final int id,form,w,h;
        final int[] r,g,b,area;
        final float[] x,y;
        final byte[] samples;
        Pattern(DataInputStream in)throws IOException{
            id=in.readUnsignedShort();form=in.readUnsignedShort();
            w=in.readUnsignedByte();h=in.readUnsignedByte();
            int n=in.readUnsignedByte();samples=new byte[3*in.readUnsignedByte()];
            r=new int[n];g=new int[n];b=new int[n];area=new int[n];x=new float[n];y=new float[n];
            for(int j=0;j<n;j++){
                r[j]=in.readUnsignedByte();g[j]=in.readUnsignedByte();b[j]=in.readUnsignedByte();
                area[j]=in.readUnsignedShort();x[j]=in.readFloat();y[j]=in.readFloat();
            }
            in.readFully(samples);
        }
    }
    private static int hash(int r,int g,int b){
        return ((r+264)>>4)*1156+((g+264)>>4)*34+((b+264)>>4);
    }
    private static final class Bank {
        final Pattern[] refs;
        final boolean[] hasForm=new boolean[1026];
        final int[] head=new int[34*34*34],next,entry;
        Bank(DataInputStream in)throws IOException{
            refs=new Pattern[in.readUnsignedShort()];
            next=new int[refs.length*6*5*6+1];entry=new int[next.length];
            int pos=0;
            for(int i=0;i<refs.length;i++){
                Pattern p=refs[i]=new Pattern(in);
                if(p.form>=10000)hasForm[p.id]=true;
                int n=Math.min(6,p.area.length);
                for(int j=0;j<n;j++)for(int k=0;k<n;k++){
                    int r=p.r[j]-p.r[k],g=p.g[j]-p.g[k],b=p.b[j]-p.b[k];
                    if(r*r+g*g+b*b<3600)continue;
                    int prev=-1;
                    for(int c=6;c<=10;c++){
                        int key=hash(r*c/10,g*c/10,b*c/10);
                        if(key==prev)continue;
                        prev=key;
                        entry[++pos]=(i<<6)|(j<<3)|k;
                        next[pos]=head[key];head[key]=pos;
                    }
                }
            }
        }
    }
    private final Bank[] banks;
    private final byte[] rgb=new byte[LIMIT*LIMIT*3];
    private final int[] count=new int[32768],sx=new int[32768],sy=new int[32768],top=new int[TOP];
    private final int[] red=new int[32768],green=new int[32768],blue=new int[32768];
    private final int[] rr=new int[14],gg=new int[14],bb=new int[14];
    private int width,height,firstRow,lastRow;
    private final byte[] gray=new byte[LIMIT*LIMIT];
    boolean panel,thinBand;
    boolean heavyPanel(){return panel && lastRow-firstRow<height*.77f;}
    // A dark header plus smooth background is not a sprite. Require edges
    // outside the band, ignoring the seam and isolated weather particles.
    private boolean hasEdges(){
        int hits=0,dark=0;
        for(int y=firstRow+5;y<lastRow-6;y++)
            for(int j=y*width+1;j<(y+1)*width-3;j++){
                int a=gray[j]&255;
                if(a<115)dark++;
                if(Math.abs(a-(gray[j+2]&255))>68 || Math.abs(a-(gray[j+2*width]&255))>68)hits++;
                if(dark>=width*height/300 && hits>=Math.max(16,width*height/1500))return true;
            }
        return false;
    }
    int species,form,runnerSpecies,runnerForm;
    boolean flat;
    float best,second;
    private final byte[][] detail=new byte[4][20*16*3];
    SpritePatterns(InputStream raw)throws IOException{
        try(DataInputStream in=new DataInputStream(new BufferedInputStream(new GZIPInputStream(raw)))){
            banks=new Bank[]{new Bank(in),new Bank(in)};
            for(byte[] d:detail)in.readFully(d);
        }
    }
    // Only after a miss. Local contrast survives interpolation and status tints
    // even when individual colors no longer occupy a single histogram bin.
    double detailScore(Mat image,int index){
        Mat small=new Mat(),reference=new Mat(16,20,CvType.CV_8UC3),response=new Mat();
        double best=0;
        try{
            reference.put(0,0,detail[index]);
            double aspect=image.cols()/(double)image.rows();
            if(aspect<.45 || aspect>2.5)return 0;
            for(int h=index<2?20:17;h<=(index<2?82:55);h=Math.round(h*1.12f)){
                int w=(int)Math.round(h*aspect);
                if(w<20)continue;
                Imgproc.resize(image,small,new Size(w,h),0,0,Imgproc.INTER_AREA);
                Imgproc.matchTemplate(small,reference,response,Imgproc.TM_CCOEFF_NORMED);
                best=Math.max(best,Core.minMaxLoc(response).maxVal);
            }
            return best;
        }finally{small.release();reference.release();response.release();}
    }
    // Avoid the extra matching pass unless the crop contains the two
    // characteristic color groups for that view.
    boolean fusionOrMegaColors(int side){
        int first=0,second=0,n=width*height;
        for(int i=0;i<n*3;i+=12){
            int r=rgb[i]&255,g=rgb[i+1]&255,b=rgb[i+2]&255;
            if(side==0){
                if(r<94 && g<94 && b<94)first++;
                if(b>155 && b-r>75 && g-r>42)second++;
            }else{
                if(r>165 && r-g>75 && r-b>70)first++;
                if(r>210 && g>210 && b>210)second++;
            }
        }
        return first>n/(side==0?40:600) && second>n/(side==0?1200:400);
    }
    private final RoaringMoon moon=new RoaringMoon(LIMIT*LIMIT);
    // Some back poses lose both tips under the HUD. Search for two broad
    // pale claws with violet rims, gold between them and a pale body below.
    // Reuse the bounded RGB buffer, without another inference or screen read.
    private int clawColor(int x,int y){
        int i=(y*width+x)*3;
        int r=rgb[i]&255,g=rgb[i+1]&255,b=rgb[i+2]&255;
        if(r>=157 && Math.max(r,Math.max(g,b))-Math.min(r,Math.min(g,b))<22)return 1;
        if(r<122 && b-r>22 && b-g>20)return 2;
        if(r>150 && r-b>68 && g-b>38)return 3;
        return 0;
    }
    private boolean patch(int x,int y,int radius,int color,int percent){
        int n=0,hits=0;
        for(int j=Math.max(0,y-radius);j<=Math.min(height-1,y+radius);j+=2)
            for(int i=Math.max(0,x-radius);i<=Math.min(width-1,x+radius);i+=2){
                n++;
                if(clawColor(i,j)==color)hits++;
            }
        return n>4 && hits*100>=n*percent;
    }
    boolean pairedClaws(){
        if(width<60 || height<45)return false;
        for(int y=4;y<height*3/4;y+=3){
            int last=-1,length=0;
            for(int x=0;x<width;){
                if(clawColor(x,y)!=1){x++;continue;}
                int start=x++;
                while(x<width && clawColor(x,y)==1)x++;
                int span=x-start,center=start+span/2;
                if(span<Math.max(9,width/12))continue;
                int d=center-last,mid=(center+last)/2;
                if(last>=0 && d>=width/4 && d<width*4/5 &&
                   Math.min(span,length)*4>d && Math.max(span,length)*3<d*2 &&
                   patch(last,y,d/10,1,65) && patch(center,y,d/10,1,65) &&
                   patch(last,y-d/5,d/8,2,17) && patch(center,y-d/5,d/8,2,17) &&
                   patch(mid,y+d/2,d/7,1,35) &&
                   (patch(mid-d/8,y+d/8,d/7,3,3) || patch(mid,y,d/6,3,3)))return true;
                last=center;length=span;
            }
        }
        return false;
    }
    boolean uprightMoon(){return moon.matches(rgb,width,height);}
    boolean hasForm(int side,int id){return banks[side].hasForm[id];}
    void match(Mat src,int side){
        thinBand=panel=false;flat=false;species=form=runnerSpecies=runnerForm=0;best=second=0;
        width=height=0;
        int w=src.cols(),h=src.rows();
        if(Math.min(w,h)<24)return;
        float ratio=Math.min(1f,LIMIT/(float)Math.max(w,h));
        width=Math.round(w*ratio);height=Math.round(h*ratio);
        if(Math.min(width,height)<12)return;
        Mat small=new Mat();
        try{
            Imgproc.resize(src,small,new Size(width,height),0,0,Imgproc.INTER_NEAREST);
            small.get(0,0,rgb);
        }finally{small.release();}
        // Exclude text bands from color counts, anchor positions and geometry.
        for(int j=0,i=0;j<width*height;j++,i+=3)
            gray[j]=(byte)(((rgb[i]&255)+2*(rgb[i+1]&255)+(rgb[i+2]&255))>>2);
        firstRow=Contrast.border(gray,width,height,false);
        lastRow=height-Contrast.border(gray,width,height,true);
        panel=firstRow>0 || lastRow<height;
        // Small status strips leave the original crop geometry intact.
        thinBand=panel && !heavyPanel();
        if(thinBand){firstRow=0;lastRow=height;panel=false;}
        if(panel && !hasEdges()){flat=true;return;}
        int n=histogram();
        Bank bank=banks[side];
        for(int a=0;a<n;a++)for(int b=a+1;b<n;b++){
            int u=top[a],v=top[b];
            int dr=red[u]-red[v],dg=green[u]-green[v],db=blue[u]-blue[v];
            if(dr*dr+dg*dg+db*db<1900)continue;
            for(int t=bank.head[hash(dr,dg,db)];t!=0;t=bank.next[t]){
                int code=bank.entry[t];
                Pattern p=bank.refs[code>>6];
                if(p.id==species && p.form==form && best>.92f)continue;
                fit(p,(code>>3)&7,code&7,u,v,dr,dg,db);
            }
        }
        // Clipping and compression bias patch areas. Estimate scale from
        // distances between matching markings instead, with no color shift.
        if(best<.73f && !flat)for(Pattern p:bank.refs)recover(p,n);
    }
    private final int[] anchors=new int[7];
    private void recover(Pattern p,int n){
        int size=Math.min(anchors.length,p.r.length),matches=0;
        for(int j=0;j<size;j++){
            int min=145;
            anchors[j]=-1;
            for(int i=0;i<n;i++){
                int k=top[i],r=red[k]-p.r[j],g=green[k]-p.g[j],b=blue[k]-p.b[j];
                int d=r*r+g*g+b*b;
                if(d<min){min=d;anchors[j]=k;}
            }
            if(anchors[j]>=0)matches++;
        }
        if(matches<3)return;
        for(int j=0;j<p.r.length;j++){rr[j]=p.r[j];gg[j]=p.g[j];bb[j]=p.b[j];}
        float score=0;
        for(int i=0;i<size;i++)for(int j=i+1;j<size;j++){
            int a=anchors[i],b=anchors[j];
            if(a<0||b<0||a==b)continue;
            float dx=p.x[i]-p.x[j],dy=p.y[i]-p.y[j],len=dx*dx+dy*dy;
            if(len<16)continue;
            float x=sx[a]/(float)count[a],y=sy[a]/(float)count[a];
            float u=x-sx[b]/(float)count[b],v=y-sy[b]/(float)count[b];
            float scale=(u*dx+v*dy)/len,span=scale*Math.max(p.w,p.h);
            if(span<24||span>Math.max(width,height)*1.25f||
              Math.abs(u-scale*dx)+Math.abs(v-scale*dy)>span*.13f)continue;
            for(int t=-2;t<=2;t++){
                float s=scale*(1+t*.05f);
                score=Math.max(score,refine(p,x-s*p.x[i],y-s*p.y[i],s));
                score=Math.max(score,refine(p,x-u-s*p.x[j],y-v-s*p.y[j],s));
            }
        }
        record(p,score);
    }
    private float refine(Pattern p,float x,float y,float s){
        float score=verify(p,x,y,s,true);
        if(score<.48f)return score;
        float bx=x,by=y,bs=s;
        for(float step=.05f;step>.01f;step*=.5f){
            x=bx;y=by;s=bs;
            for(int k=-1;k<=1;k++)for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
                float ds=k*step*s;
                float u=x+i*step*s*24-ds*p.w/2,v=y+j*step*s*24-ds*p.h/2;
                float next=verify(p,u,v,s+ds,true);
                if(next>score){score=next;bx=u;by=v;bs=s+ds;}
            }
        }
        // A scaled edge often lands between adjacent pixels. Allow one
        // neighboring sample only after the transform is independently strong.
        return score>=.61f && (bs>=1.5f || (p.form>=10000 && p.form!=10062 && p.form!=10063 && score>=.68f)) ? verify(p,bx,by,bs,true,true):score;
    }
    private int histogram(){
        Arrays.fill(count,0);
        for(int y=firstRow,i=firstRow*width*3;y<lastRow;y++)for(int x=0;x<width;x++){
            int r=rgb[i++]&255,g=rgb[i++]&255,b=rgb[i++]&255;
            int k=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
            if(count[k]++==0){sx[k]=sy[k]=red[k]=green[k]=blue[k]=0;}
            sx[k]+=x;sy[k]+=y;red[k]+=r;green[k]+=g;blue[k]+=b;
        }
        int n=0,distinct=0,largest=0;
        for(int k=0;k<count.length;k++){
            int c=count[k];
            if(c>0)distinct++;
            largest=Math.max(largest,c);
            if(c<9||c>width*height*.38f)continue;
            int j=n;
            while(j>0&&count[top[j-1]]<c){
                if(j<TOP)top[j]=top[j-1];j--;
            }
            if(j<TOP)top[j]=k;
            n=Math.min(n+1,TOP);
        }
        // Blank backgrounds and flat menu text sometimes resemble a small sprite.
        flat=distinct<2 || (distinct<=3 && largest>width*height*.80f);
        for(int j=0;j<n;j++){
            int k=top[j];red[k]/=count[k];green[k]/=count[k];blue[k]/=count[k];
        }
        return n;
    }
    private void fit(Pattern p,int a,int b,int u,int v,int dr,int dg,int db){
        int r=p.r[a]-p.r[b],g=p.g[a]-p.g[b],z=p.b[a]-p.b[b];
        float contrast=(dr*r+dg*g+db*z)/(float)(r*r+g*g+z*z);
        if(contrast<.56f||contrast>1.14f)return;
        float tr=red[u]-contrast*p.r[a],tg=green[u]-contrast*p.g[a],tb=blue[u]-contrast*p.b[a];
        float limit=Math.max(18,272-255*contrast);
        if(tr< -24||tg< -24||tb< -24||tr>limit||tg>limit||tb>limit)return;
        float aa=count[u]/(float)p.area[a],ab=count[v]/(float)p.area[b];
        if(aa>ab*2.6f||ab>aa*2.6f)return;
        float scale=(float)Math.sqrt((count[u]+count[v])/(float)(p.area[a]+p.area[b]));
        float span=scale*Math.max(p.w,p.h);
        if(span<14 || span>Math.max(width,height)*1.2f)return;
        float ax=sx[u]/(float)count[u]-scale*p.x[a],ay=sy[u]/(float)count[u]-scale*p.y[a];
        float bx=sx[v]/(float)count[v]-scale*p.x[b],by=sy[v]/(float)count[v]-scale*p.y[b];
        float disagreement=Math.abs(ax-bx)+Math.abs(ay-by);
        if(disagreement>span*.36f+2)return;
        for(int j=0;j<p.r.length;j++){
            rr[j]=Math.round(tr+contrast*p.r[j]);gg[j]=Math.round(tg+contrast*p.g[j]);bb[j]=Math.round(tb+contrast*p.b[j]);
        }
        float score=verify(p,(ax+bx)/2,(ay+by)/2,scale);
        // A menu can cover just one of the patches. Try the other patch
        // independently rather than forcing their centers to agree.
        if(score<.8f && disagreement>1.2f){
            float sa=(float)Math.sqrt(aa),sb=(float)Math.sqrt(ab);
            score=Math.max(score,verify(p,ax+(scale-sa)*p.x[a],ay+(scale-sa)*p.y[a],sa));
            score=Math.max(score,verify(p,bx+(scale-sb)*p.x[b],by+(scale-sb)*p.y[b],sb));
        }
        // Recheck subpixel alignment of small forms before rejecting a
        // borderline match. Keep the normal margin and acceptance thresholds.
        if(p.form>=10000 && p.form!=10062 && p.form!=10063 && span<120 && score>=.67f && score<.73f && best<.73f){
            score=Math.max(score,refine(p,(ax+bx)/2,(ay+by)/2,scale));
            score=Math.max(score,refine(p,ax,ay,scale));
            score=Math.max(score,refine(p,bx,by,scale));
        }
        record(p,score);
    }
    private void record(Pattern p,float score){
        if(score<.44f)return;
        if(score>best){
            if(p.id!=species||p.form!=form){second=best;runnerSpecies=species;runnerForm=form;}
            best=score;species=p.id;form=p.form;
        }else if((p.id!=species||p.form!=form)&&score>second){second=score;runnerSpecies=p.id;runnerForm=p.form;}
    }
    private float verify(Pattern p,float left,float topY,float scale){
        return verify(p,left,topY,scale,false);
    }
    private float verify(Pattern p,float left,float topY,float scale,boolean clipped){
        return verify(p,left,topY,scale,clipped,false);
    }
    private boolean near(int pos,int c){
        int r=(rgb[pos]&255)-rr[c],g=(rgb[pos+1]&255)-gg[c],b=(rgb[pos+2]&255)-bb[c];
        return r*r+g*g+b*b<550;
    }
    private float verify(Pattern p,float left,float topY,float scale,boolean clipped,boolean edges){
        int hits=0,colors=0,twice=0,visible=0;
        byte[] data=p.samples;
        for(int i=0;i<data.length;i+=3){
            if(i==96 && hits<(clipped?7:10))return 0;
            int x=Math.round(left+scale*(data[i]+.5f)),y=Math.round(topY+scale*(data[i+1]+.5f));
            if(x<0||y<firstRow||x>=width||y>=lastRow)continue;
            visible++;
            int pos=(y*width+x)*3,c=data[i+2];
            int r=(rgb[pos]&255)-rr[c],g=(rgb[pos+1]&255)-gg[c],b=(rgb[pos+2]&255)-bb[c];
            if(r*r+g*g+b*b<(clipped?900:550) || (edges &&
                ((x>0 && near(pos-3,c)) || (x+1<width && near(pos+3,c)) ||
                 (y>0 && near(pos-width*3,c)) || (y+1<height && near(pos+width*3,c))))){
                hits++;twice|=colors&(1<<c);colors|=1<<c;}
        }
        return Integer.bitCount(twice)>=Math.min(4,p.r.length)?hits/(clipped?Math.max(visible,data.length*.22f):data.length/3f):0;
    }
}
