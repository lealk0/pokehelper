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
        final int[] head=new int[34*34*34],next,entry;
        Bank(DataInputStream in)throws IOException{
            refs=new Pattern[in.readUnsignedShort()];
            next=new int[refs.length*6*5*6+1];entry=new int[next.length];
            int pos=0;
            for(int i=0;i<refs.length;i++){
                Pattern p=refs[i]=new Pattern(in);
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
    private int width,height;
    int species,form,runnerSpecies,runnerForm;
    boolean flat;
    float best,second;
    SpritePatterns(InputStream raw)throws IOException{
        try(DataInputStream in=new DataInputStream(new BufferedInputStream(new GZIPInputStream(raw)))){
            banks=new Bank[]{new Bank(in),new Bank(in)};
        }
    }
    void match(Mat src,int side){
        flat=false;species=form=runnerSpecies=runnerForm=0;best=second=0;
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
    }
    private int histogram(){
        Arrays.fill(count,0);
        for(int y=0,i=0;y<height;y++)for(int x=0;x<width;x++){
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
        if(score<.44f)return;
        if(score>best){
            if(p.id!=species||p.form!=form){second=best;runnerSpecies=species;runnerForm=form;}
            best=score;species=p.id;form=p.form;
        }else if((p.id!=species||p.form!=form)&&score>second){second=score;runnerSpecies=p.id;runnerForm=p.form;}
    }
    private float verify(Pattern p,float left,float topY,float scale){
        int hits=0,colors=0,twice=0;
        byte[] data=p.samples;
        for(int i=0;i<data.length;i+=3){
            if(i==96 && hits<10)return 0;
            int x=Math.round(left+scale*(data[i]+.5f)),y=Math.round(topY+scale*(data[i+1]+.5f));
            if(x<0||y<0||x>=width||y>=height)continue;
            int pos=(y*width+x)*3,c=data[i+2];
            int r=(rgb[pos]&255)-rr[c],g=(rgb[pos+1]&255)-gg[c],b=(rgb[pos+2]&255)-bb[c];
            if(r*r+g*g+b*b<550){hits++;twice|=colors&(1<<c);colors|=1<<c;}
        }
        return Integer.bitCount(twice)>=Math.min(4,p.r.length)?hits*3f/data.length:0;
    }
}
