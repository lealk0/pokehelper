package io.github.lealk0.pokehelper.demo;

import ai.onnxruntime.*;
import java.io.*;
import java.nio.FloatBuffer;
import java.util.*;
import java.util.zip.GZIPInputStream;
import org.opencv.core.*;
import org.opencv.features2d.SIFT;
import org.opencv.imgproc.Imgproc;

/** All inference is local and serialized on CaptureService's worker. */
final class PokeVision implements AutoCloseable {
    interface Assets { InputStream open(String file) throws IOException; }
    static final int N=1025;
    private final OrtEnvironment env=OrtEnvironment.getEnvironment();
    private final OrtSession session;
    private final SIFT sift=SIFT.create(0,3,.025,12,1.3);
    private final Table refs,parts;
    private final SpritePatterns patterns;
    private final Contrast contrast;
    private final Mat vectors=new Mat(),empty=new Mat();
    private static final class Table {
        final int[] start=new int[2*N+1];
        final byte[] xy,features;
        final float[] norm;
        Table(InputStream stream,int size,int count) throws IOException {
            try(DataInputStream in=new DataInputStream(new BufferedInputStream(new GZIPInputStream(stream)))) {
                if(in.readInt()!=2*N || in.readInt()!=count)throw new IOException("PokeVision index");
                for(int i=1;i<start.length;i++)start[i]=start[i-1]+in.readInt();
                if(start[2*N]!=count)throw new IOException("Invalid feature count");
                xy=new byte[size==64?2*count:0];in.readFully(xy);
                features=new byte[count*size];in.readFully(features);
                norm=new float[count];
                for(int i=0,p=0;i<count;i++){
                    int sq=0;
                    for(int k=0;k<size;k++){
                        int f=features[p++];if(size==64)f&=255;
                        sq+=f*f;
                    }
                    norm[i]=(float)(1/Math.sqrt(Math.max(1,sq)));
                }
            }
        }
    }

    PokeVision(Assets files) throws IOException,OrtException {
        contrast=new Contrast(files.open("contrast.dat"));
        patterns=new SpritePatterns(files.open("patterns.dat"));
        arcanine.load(files.open("arcanine.txt"));
        readForms(files.open("forms.txt"));
        refs=new Table(files.open("referencias.dat"),256,5110);
        parts=new Table(files.open("partes.dat"),64,136350);
        try(InputStream in=files.open("PokeVision1025.onnx");
            OrtSession.SessionOptions options=new OrtSession.SessionOptions()){
            ByteArrayOutputStream bytes=new ByteArrayOutputStream();
            byte[] block=new byte[65536];int n;
            while((n=in.read(block))!=-1)bytes.write(block,0,n);
            options.setIntraOpNumThreads(2);options.setInterOpNumThreads(1);
            session=env.createSession(bytes.toByteArray(),options);
        }
        float[] v=new float[refs.features.length];
        for(int i=0;i<v.length;i++)v[i]=refs.features[i]*refs.norm[i/256];
        vectors.create(5110,256,CvType.CV_32F);vectors.put(0,0,v);
    }
    @Override public void close(){
        contrast.close();vectors.release();empty.release();sift.clear();
        try{session.close();}catch(OrtException ignored){}
    }

    // Windows relative to the first rectangle. The user may redraw that rectangle.
    private static final double[][] BACK={{0,0,1,1},{.076,.046,.928,1},{.123,.096,.907,.989}};
    private static final double[][] FRONT={{0,0,1,1},{.105,.055,.882,.917},{.231,.150,.808,.841},{.269,.175,.718,.850},{.12,.08,.655,.83}};
    private static Mat crop(Mat src,double[] r){
        return src.submat((int)(r[1]*src.rows()),(int)(r[3]*src.rows()),(int)(r[0]*src.cols()),(int)(r[2]*src.cols()));
    }
    private static void resize(Mat src,Mat dst,int w,int h){
        Imgproc.resize(src,dst,new Size(w,h),0,0,src.cols()>w?Imgproc.INTER_AREA:Imgproc.INTER_LINEAR);
    }
    private float[][] infer(List<Mat> images,int side) throws OrtException {
        int n=images.size(),off=side*N;
        float[] input=new float[n*3072];byte[] pixels=new byte[3072];
        Mat small=new Mat(),embed=new Mat(),sim=new Mat();
        try{
            for(int j=0;j<n;j++){
                resize(images.get(j),small,32,32);
                small.get(0,0,pixels);
                for(int k=0;k<1024;k++)for(int c=0;c<3;c++)
                    input[j*3072+1024*c+k]=(pixels[3*k+c]&255)/127.5f-1;
            }
            try(OnnxTensor x=OnnxTensor.createTensor(env,FloatBuffer.wrap(input),new long[]{n,3,32,32});
                OrtSession.Result outputs=session.run(Collections.singletonMap("rgb",x))){
                float[][] logits=(float[][])outputs.get(0).getValue();
                float[][] features=(float[][])outputs.get(1).getValue();
                arcanine.observe(features,side);
                embed.create(n,256,CvType.CV_32F);
                for(int j=0;j<n;j++)embed.put(j,0,features[j]);
                Core.gemm(embed,vectors,1,empty,0,sim,Core.GEMM_2_T);
                float[] row=new float[5110];
                float[][] result=new float[n][N];
                for(int j=0;j<n;j++){
                    sim.get(j,0,row);
                    for(int k=refs.start[off];k<refs.start[off+N];k++)peak[k]=Math.max(peak[k],row[k]);
                    for(int i=0;i<N;i++){
                        float best=-1;
                        for(int k=refs.start[off+i];k<refs.start[off+i+1];k++)best=Math.max(best,row[k]);
                        result[j][i]=Math.max(.72f*logits[j][off+i]/32+.28f*best,1.38f*best-.49f);
                    }
                }
                return result;
            }
        }finally{small.release();embed.release();sim.release();}
    }
    private static int decide(float[] scores){
        int id=0;float a=-1,b=-1;
        for(int i=0;i<N;i++){
            float s=scores[i];
            if(s>a){b=a;a=s;id=i+1;}else b=Math.max(b,s);
        }
        return a>=.43f && a-b>=.045f?id:0;
    }

    // Match local features only among plausible classes. Mutual matches must
    // agree on sprite orientation and displacement before increasing a score.
    private float verify(float[] similarities,int q,int stride,int base,int first,int count,KeyPoint[] points){
        int[] choice=new int[count],reverse=new int[q];
        float[] max=new float[count];
        for(int i=0;i<q;i++){
            int p=i*stride+base;
            for(int j=0;j<count;j++){
                float v=similarities[p+j];
                if(v>max[j]){max[j]=v;choice[j]=i;}
                if(v>similarities[p+reverse[i]])reverse[i]=j;
            }
        }
        int[] matches=new int[count];int n=0;
        for(int j=0;j<count;j++)if(max[j]>.855 && reverse[choice[j]]==j)matches[n++]=j;
        if(n<3)return 0;
        float best=0;
        for(int i=0;i<n;i++){
            int u=matches[i],a=2*(first+u);
            Point origin=points[choice[u]].pt;
            double[] scales=new double[n];int len=0;
            for(int j=0;j<n;j++){
                int v=matches[j],b=2*(first+v);
                Point p=points[choice[v]].pt;
                double dx=p.x-origin.x,dy=p.y-origin.y;
                int x=(parts.xy[b]&255)-(parts.xy[a]&255),y=(parts.xy[b+1]&255)-(parts.xy[a+1]&255);
                double dist=x*x+y*y;
                if(dist<=36)continue;
                double k=(dx*x+dy*y)/dist;
                if(k<=.33||k>=1.65)continue;
                dx-=k*x;dy-=k*y;
                if(dx*dx+dy*dy<21)scales[len++]=k;
            }
            if(len<2)continue;
            Arrays.sort(scales,0,len);
            double scale=(scales[(len-1)/2]+scales[len/2])*.5;
            int votes=0;float sum=0;
            for(int j=0;j<n;j++){
                int v=matches[j],b=2*(first+v);
                Point p=points[choice[v]].pt;
                double dx=p.x-origin.x-scale*((parts.xy[b]&255)-(parts.xy[a]&255));
                double dy=p.y-origin.y-scale*((parts.xy[b+1]&255)-(parts.xy[a+1]&255));
                if(dx*dx+dy*dy<49){sum+=(max[v]-.84f)*10;votes++;}
            }
            if(votes>=3)best=Math.max(sum,best);
        }
        return best;
    }
    private int local(Mat image,int side,float[] score,float[] support){
        Mat small=new Mat(),gray=new Mat(),d=new Mat(),q=new Mat(),r=new Mat(),product=new Mat();
        MatOfKeyPoint detected=new MatOfKeyPoint();
        try{
            double ratio=166.0/Math.max(image.cols(),image.rows());
            resize(image,small,Math.max(2,(int)Math.round(image.cols()*ratio)),Math.max(2,(int)Math.round(image.rows()*ratio)));
            Imgproc.cvtColor(small,gray,Imgproc.COLOR_RGB2GRAY);
            sift.detect(gray,detected);
            KeyPoint[] points=detected.toArray();
            Arrays.sort(points,(a,b)->Float.compare(b.response,a.response));
            boolean[] used=new boolean[32*32];int n=0;
            for(KeyPoint p:points){
                if(p.size<3||p.size>23)continue;
                int k=(int)(p.pt.y/6)*32+(int)(p.pt.x/6);
                if(used[k])continue;
                used[k]=true;p.angle=0;points[n++]=p;
                if(n==150)break;
            }
            if(n<4)return n;
            points=Arrays.copyOf(points,n);
            detected.fromArray(points);sift.compute(gray,detected,d);
            float[] raw=new float[n*128],compressed=new float[n*64];
            d.get(0,0,raw);
            for(int i=0;i<n;i++){
                double sum=0;
                for(int j=i*64;j<(i+1)*64;j++){
                    float v=(float)Math.rint(12*Math.sqrt(raw[2*j]+raw[2*j+1]));
                    sum+=v*v;compressed[j]=v;
                }
                float inv=(float)(1/Math.sqrt(Math.max(1,sum)));
                for(int j=i*64;j<(i+1)*64;j++)compressed[j]*=inv;
            }
            Integer[] order=new Integer[N];for(int i=0;i<N;i++)order[i]=i;
            Arrays.sort(order,(a,b)->Float.compare(score[b],score[a]));
            int length=0;
            for(int i=0;i<80;i++){int id=order[i]+side*N;length+=parts.start[id+1]-parts.start[id];}
            float[] bank=new float[length*64];
            int offset=0;
            for(int i=0;i<80;i++){
                int id=order[i]+side*N;
                for(int k=parts.start[id];k<parts.start[id+1];k++)
                    for(int j=0;j<64;j++)bank[offset++]=(parts.features[k*64+j]&255)*parts.norm[k];
            }
            q.create(n,64,CvType.CV_32F);q.put(0,0,compressed);
            r.create(length,64,CvType.CV_32F);r.put(0,0,bank);
            Core.gemm(q,r,1,empty,0,product,Core.GEMM_2_T);
            float[] sim=new float[n*length];product.get(0,0,sim);
            offset=0;
            for(int i=0;i<80;i++){
                int id=order[i]+side*N,k=parts.start[id],size=parts.start[id+1]-k;
                if(size>2)support[order[i]]=verify(sim,n,length,offset,k,size,points);
                offset+=size;
            }
            return n;
        }finally{
            small.release();gray.release();d.release();q.release();r.release();product.release();detected.release();
        }
    }
    private int retry(Mat image,float[] scores,float[] support)throws OrtException {
        List<Mat> list=new ArrayList<>();
        try{
            for(double pad:new double[]{.05,.17,.27})for(double y:new double[]{0,.14,.23})for(double end:new double[]{.89,1}){
                Mat clip=crop(image,new double[]{0,y,1,end}),out=new Mat();
                list.add(out);
                try{
                    Core.copyMakeBorder(clip,out,0,(int)(image.rows()*.15),(int)(image.cols()*pad),0,Core.BORDER_CONSTANT,Scalar.all(135));
                    Imgproc.rectangle(out,new Point(0,(.64-y)*image.rows()),new Point((.37+pad)*image.cols(),out.rows()),Scalar.all(135),-1);
                }finally{clip.release();}
            }
            float[][] views=infer(list,0);
            for(int i=0;i<N;i++){
                float a=-1,b=-1,c=-1;
                for(float[] row:views){float z=row[i];if(z>a){c=b;b=a;a=z;}else if(z>b){c=b;b=z;}else c=Math.max(z,c);}
                scores[i]=.32f*scores[i]+.68f*(a+b+c)/3+.05f*Math.min(3,Math.max(0,support[i]-1.25f));
            }
            int id=decide(scores);
            return id>0&&support[id-1]>=2.1?id:0;
        }finally{for(Mat v:list)v.release();}
    }
    private Mat focus(Mat src){
        int w=src.cols(),h=src.rows();
        double ratio=208.0/Math.max(w,h);
        int sw=(int)Math.round(w*ratio),sh=(int)Math.round(h*ratio);
        if(Math.min(sw,sh)<32)return null;
        Mat sm=new Mat(),gray=new Mat();
        try{
            resize(src,sm,sw,sh);
            Imgproc.cvtColor(sm,gray,Imgproc.COLOR_RGB2GRAY);
            byte[] bytes=new byte[sw*sh];gray.get(0,0,bytes);
            SpriteLocator.Box box=SpriteLocator.locate(bytes,sw,sh);
            if(box==null||box.fraction(sw,sh)>1.02)return null;
            int limit=Math.min(h,(int)Math.round(box.limit/ratio));
            int size=(int)Math.round(Math.max(box.w,box.h)*1.22/ratio);
            size=Math.min(size,Math.min(w,h));
            if(size<22)return null;
            int left=(int)Math.round((box.x+.5*box.w)/ratio-size*.5);
            int top=(int)Math.round((box.y+.5*box.h)/ratio-size*.5);
            left=Math.max(0,Math.min(w-size,left));
            top=Math.max(0,Math.min(h-size,top));
            if(top+size<=limit)return src.submat(top,top+size,left,left+size);
            // Keep the scale and aspect ratio while masking the menu below.
            if(limit-top<20)return null;
            Mat visible=src.submat(top,limit,left,left+size),padded=new Mat();
            try{
                Core.copyMakeBorder(visible,padded,0,top+size-limit,0,0,
                   Core.BORDER_CONSTANT | Core.BORDER_ISOLATED,Scalar.all(135));
                return padded;
            }finally{visible.release();}
        }finally{gray.release();sm.release();}
    }
    // Indexed by primary type in the National data. Only use palette evidence
    // alongside a model match. Never identify a species from colors alone.
    private static final int[][] PLUMAGE={
        {14,0xfeecc7,0xf8cbe0,0xf28aa5,0xddaf86,0xe05a7c,0xbf8694,0x9f6b66,0x7c5660,0x9e3648},
        {10,0xf14b50,0xd23131,0x7b2222,0x524949},
        {13,0xfee430,0xd2a817,0xfff793,0xd2bb68},
        {8,0x858dc5,0x5e55a6,0x54a6c5,0x95dbea,0x444573}
    };
    // Rows use the same stable order as referencias.dat. Retain the strongest
    // match for each template across all crops of this frame, on one side only.
    private final int[] variants=new int[5110];
    private final int[][] shades=new int[5110][];
    private final float[] peak=new float[5110];
    private void readForms(InputStream input)throws IOException{
        try(BufferedReader in=new BufferedReader(new InputStreamReader(input,"UTF-8"))){
            for(String line;(line=in.readLine())!=null;){
                String[] cells=line.split(" ");
                int k=Integer.parseInt(cells[0]);
                variants[k]=Integer.parseInt(cells[1]);
                shades[k]=new int[cells.length-2];
                for(int j=2;j<cells.length;j++)shades[k][j-2]=Integer.parseInt(cells[j]);
            }
        }
    }
    private static float coverage(int[] colors,byte[] pixels){
        if(colors.length==0)return 0;
        int distinct=0;
        for(int c:colors){
            int hits=0;
            for(int j=0;j<pixels.length;j+=3){
                int r=(pixels[j]&255)-(c>>16);
                if(Math.abs(r)>19)continue;
                int g=(pixels[j+1]&255)-((c>>8)&255),b=(pixels[j+2]&255)-(c&255);
                if(r*r+g*g+b*b<400 && ++hits>=3){distinct++;break;}
            }
        }
        return distinct/(float)Math.max(6,colors.length);
    }
    private final ArcanineForm arcanine=new ArcanineForm();
    private int chooseForm(int id,int side,Mat image){
        int index=side*N+id-1,start=refs.start[index],end=refs.start[index+1];
        if(variants[start]==0)return 0;
        Mat box=focus(image),small=new Mat();
        byte[] pixels=new byte[64*64*3];
        try{
            Imgproc.resize(box==null?image:box,small,new Size(64,64),0,0,Imgproc.INTER_NEAREST);
            small.get(0,0,pixels);
        }finally{small.release();if(box!=null)box.release();}
        if(id==ArcanineForm.KANTO){
            int coat=arcanine.identify(pixels);
            if(coat!=0)return coat;
            if(arcanine.strongShape()!=0)return arcanine.strongShape();
        }
        float first=-1,second=-1;
        int winner=0;
        for(int k=start;k<end;k++){
            float score=peak[k]+.26f*coverage(shades[k],pixels);
            if(score>first){
                if(winner!=variants[k])second=first;
                first=score;winner=variants[k];
            }else if(variants[k]!=winner)second=Math.max(second,score);
        }
        return first>=.52f && first-second>=.022f?winner:0;
    }
    // Some alternate sprites have little resemblance to the base class.
    // Rescue an inconclusive classification only when the best matching
    // template beats other species and its own palette is visible.
    private int alternate(Mat image,int side){
        int best=-1,owner=0;
        float first=0,second=0;
        for(int i=side*N;i<(side+1)*N;i++){
            for(int k=refs.start[i];k<refs.start[i+1];k++){
                if(peak[k]>first){
                    if(owner!=i+1)second=first;
                    first=peak[k];best=k;owner=i+1;
                }else if(owner!=i+1)second=Math.max(second,peak[k]);
            }
        }
        if(best<0 || variants[best]<10000 || first<.72f || first-second<.055f)return 0;
        Mat small=new Mat();
        try{
            byte[] pixels=new byte[96*96*3];
            Imgproc.resize(image,small,new Size(96,96),0,0,Imgproc.INTER_NEAREST);
            small.get(0,0,pixels);
            return coverage(shades[best],pixels)>=.60f?(owner-1)%N+1:0;
        }finally{small.release();}
    }
    private int style;
    int style(){return style;}
    private static int plumage(Mat image,boolean strict){
        Mat small=new Mat();
        try{
            Imgproc.resize(image,small,new Size(96,96),0,0,Imgproc.INTER_NEAREST);
            byte[] rgb=new byte[96*96*3];small.get(0,0,rgb);
            int winner=0,top=0,next=0;
            for(int[] palette:PLUMAGE){
                int[] hits=new int[palette.length];
                int total=0,distinct=0;
                for(int p=0;p<rgb.length;p+=3){
                    int best=strict?300:900,bin=0;
                    for(int j=1;j<palette.length;j++){
                        int c=palette[j];
                        int dr=(rgb[p]&255)-(c>>16),dg=(rgb[p+1]&255)-((c>>8)&255),db=(rgb[p+2]&255)-(c&255);
                        int d=dr*dr+dg*dg+db*db;
                        if(d<best){bin=j;best=d;}
                    }
                    if(bin!=0){total++;if(++hits[bin]==(strict?2:5))distinct++;}
                }
                if(distinct<(strict?6:2))continue;
                if(total>top){next=top;top=total;winner=palette[0];}
                else next=Math.max(next,total);
            }
            return top>=40 && top>next*1.4?winner:0;
        }finally{small.release();}
    }
    int classify(Mat image,int side)throws OrtException{
        Arrays.fill(peak,0);
        arcanine.reset();
        style=0;
        patterns.match(image,side);
        if(patterns.flat)return 0;
        // Species without selectable forms must keep the same empty form key
        // whether the spatial match or the network wins.
        if(patterns.species>0 && patterns.species!=741 &&
           !patterns.hasForm(side,patterns.species) && variants[refs.start[side*N+patterns.species-1]]==0)patterns.form=0;
        // Strong spatial agreement across several distinct patches. For two
        // visually indistinguishable species, let the temporal filter wait.
        float margin=patterns.best-patterns.second;
        if(BattleGate.identicalMegas(patterns.species,patterns.form,patterns.best,
                patterns.runnerSpecies,patterns.runnerForm,patterns.second))
            return BattleGate.MEGA_CHOICE;
        // The two apples share one sprite. Only a strong matching pair
        // warrants a question. Toxtricity has one G-Max drawing for both forms.
        if(patterns.best>=.73f && (patterns.form==10216 || patterns.form==10217) &&
           (margin>=.085f || (patterns.second>=.70f &&
           ((patterns.form==10216 && patterns.runnerForm==10217) ||
            (patterns.form==10217 && patterns.runnerForm==10216)))))
            return BattleGate.APPLE_CHOICE;
        if(patterns.form==10219 && patterns.best>=.73f && margin>=.085f)
            return BattleGate.TOXTRICITY_CHOICE;
        // Both Mega Meowstic sprites are identical in some packs.
        if(patterns.best>=.73f && margin<.035f && patterns.species==678 &&
           patterns.runnerSpecies==678 && ((patterns.form==10314 && patterns.runnerForm==10326) ||
           (patterns.form==10326 && patterns.runnerForm==10314))){
            style=11020;
            return 678;
        }
        if(patterns.best>=.73f){
            if(margin>=.085f){
                style=patterns.form;
                return patterns.species;
            }
            if(margin<.035f && patterns.runnerSpecies!=patterns.species)return 0;
        }
        if(side==0 && patterns.pairedClaws()){style=10315;return 740;}
        if(side==1 && !patterns.panel && patterns.uprightMoon())return 1005;

        // Cross-check a weak palette match against local contrast. Similar
        // silhouettes must still win against the nearest competing form.
        if(!patterns.thinBand){
            contrast.find(image,side);
            if(contrast.best>=.50 && contrast.best-contrast.next>=.10){
                if(contrast.key==10216)return BattleGate.APPLE_CHOICE;
                if(contrast.key==10219)return BattleGate.TOXTRICITY_CHOICE;
                style=contrast.key==10314?11020:contrast.key;
                return contrast.id;
            }
            if(contrast.best>=.64 && contrast.runner==contrast.id && contrast.best-contrast.next<.1)
                return contrast.id; // Shape is clear, but color variants are tied.
            if(patterns.panel || contrast.panel)return 0;
        }
        int id=classifyViews(image,side);
        if(id==0)id=alternate(image,side);
        // Rescue a missed view only when shape and multi-color evidence agree.
        if(id==0 && arcanine.strongShape()!=0){
            Mat small=new Mat();
            try{
                byte[] pixels=new byte[64*64*3];
                Imgproc.resize(image,small,new Size(64,64),0,0,Imgproc.INTER_NEAREST);
                small.get(0,0,pixels);
                if(arcanine.identify(pixels)==arcanine.strongShape())id=ArcanineForm.KANTO;
            }finally{small.release();}
        }
        // Partial matches may refine a confirmed species but cannot replace it.
        if(patterns.form!=10219 && patterns.form!=10216 && patterns.form!=10217 && patterns.best>=.55f && margin>=.065f && id==patterns.species){
            style=patterns.form;
            return id;
        }
        if(patterns.form!=10219 && patterns.form!=10216 && patterns.form!=10217 && patterns.best>=.65f && margin>=.085f && id==0){
            int slot=side*N+patterns.species-1;
            for(int k=refs.start[slot];k<refs.start[slot+1];k++){
                if(peak[k]>.46f){style=patterns.form;return patterns.species;}
            }
        }
        // A compressed frame may lose the exact palette. Require a strong
        // spatial correlation and never override another confirmed species.
        if((id==0 || id==(side==0?6:646)) && patterns.fusionOrMegaColors(side)
                && patterns.detailScore(image,2+side)>=.70){
            style=side==0?10034:10023;
            return side==0?6:646;
        }
        if(id==0 && patterns.detailScore(image,side)>=.68){
            if(side==0){style=10277;return 1024;} // Stellar shell
            return 1005; // Roaring Moon, front
        }
        if((id==841 || id==842) && (patterns.form==10216 || patterns.form==10217))
            return BattleGate.APPLE_CHOICE;
        if(id==741){
            Mat box=focus(image);
            try{style=plumage(box==null?image:box,false);}
            finally{if(box!=null)box.release();}
            // The first two references are the base and shiny, followed by
            // Pa'u, Pom-Pom and Sensu. A tint can wash out the plumage vote.
            int start=refs.start[side*N+id-1];
            if(refs.start[side*N+id]-start==5){
                float[] sim={Math.max(peak[start],peak[start+1]),peak[start+2],peak[start+3],peak[start+4]};
                int[] keys={10,14,13,8};
                float top=0,next=0;int winner=0;
                for(int j=0;j<4;j++){
                    if(sim[j]>top){next=top;top=sim[j];winner=keys[j];}
                    else next=Math.max(next,sim[j]);
                }
                if(top>=.57f && top-next>=.09f)style=winner;
            }
        }
        if(id>0 && id!=741)style=chooseForm(id,side,image);
        return id;
    }
    private int classifyViews(Mat image,int side)throws OrtException{
        Mat focused=focus(image);
        if(focused==null)return classifyRegion(image,side);
        try{
            int zoom=classifyRegion(focused,side);
            double fraction=focused.cols()/(double)Math.min(image.rows(),image.cols());
            if(fraction<.58)return zoom;
            int wide=classifyRegion(image,side);
            if(zoom==0)return wide;
            if(wide==0||wide==zoom)return zoom;
            return 0;
        }finally{focused.release();}
    }
    private int classifyRegion(Mat image,int side)throws OrtException{
        if(image.cols()<24||image.rows()<24)return 0;
        List<Mat> views=new ArrayList<>();
        try{
            for(double[] rect:side==0?BACK:FRONT)views.add(crop(image,rect));
            float[][] values=infer(views,side);
            float[] scores=new float[N],support=new float[N];
            for(int i=0;i<N;i++){
                float max=-1,sum=0;
                for(float[] row:values){max=Math.max(row[i],max);sum+=row[i];}
                scores[i]=.67f*max+.33f*sum/values.length;
            }
            int count=local(image,side,scores,support);
            float max=-1;
            for(int i=0;i<N;i++){
                scores[i]+=.085f*Math.min(8,Math.max(0,support[i]-4));
                max=Math.max(max,scores[i]);
            }
            // Pa'u changes silhouette during the wing cycle. Require six
            // distinct plumage shades AND a plausible model score in a view.
            if(scores[740]>=.14f && scores[740]>=max-.32f){
                for(float[] view:values)if(view[740]>=.24f){
                    if(plumage(image,true)==14)return 741;
                    break;
                }
            }
            if(count<15&&max<.60)return 0;
            int result=decide(scores);
            if(result!=0 || max<=.31)return result;
            if(side==0)return retry(image,scores,support);
            // A small or moving opponent may occupy only the center of the window.
            for(int j:new int[]{2,4}){
                float[] votes=new float[N];
                local(views.get(j),1,scores,votes);
                for(int i=0;i<N;i++)votes[i]=scores[i]+.085f*Math.min(8,Math.max(0,votes[i]-4));
                result=decide(votes);
                if(result!=0)return result;
            }
            return 0;
        }finally{for(Mat m:views)m.release();}
    }
}
