package io.github.lealk0.pokehelper.demo;

import java.io.*;
import java.util.zip.GZIPInputStream;
import org.opencv.core.*;
import org.opencv.imgproc.Imgproc;

/** Recheck blurred or partly covered forms on the same frame, only after a miss. */
final class Contrast implements AutoCloseable {
    private static final int SIZE=20;
    private static Mat edges(Mat gray) {
        Mat out=new Mat(),blur=new Mat();
        try{
            Imgproc.GaussianBlur(gray,blur,new Size(5,5),1.3);
            Core.addWeighted(gray,1,blur,-1,0,out,CvType.CV_32F);
            return out;
        } finally {blur.release();}
    }
    private static final class Ref {
        final int id,key;
        final Mat tile;
        Ref(DataInputStream in)throws IOException{
            id=in.readUnsignedShort();key=in.readUnsignedShort();
            byte[] data=new byte[SIZE*SIZE];in.readFully(data);
            Mat m=new Mat(SIZE,SIZE,CvType.CV_8UC1);
            try{m.put(0,0,data);tile=edges(m);}finally{m.release();}
        }
    }
    private final Ref[][] banks=new Ref[2][];
    Contrast(InputStream raw)throws IOException {
        try(DataInputStream in=new DataInputStream(new BufferedInputStream(new GZIPInputStream(raw)))){
            for(int i=0;i<2;i++){
                Ref[] bank=banks[i]=new Ref[in.readUnsignedShort()];
                for(int j=0;j<bank.length;j++)bank[j]=new Ref(in);
            }
        }
    }
    public void close(){for(Ref[] bank:banks)for(Ref r:bank)r.tile.release();}
    int id,key,runner;
    double best,next;
    boolean panel;
    // A solid strip that spans the crop, with possible text in the middle.
    static int border(byte[] data,int w,int h,boolean bottom){
        int end=0,bad=0;
        for(int y=0;y<h*2/5;y++){
            int start=(bottom?h-y-1:y)*w,base=data[start+w/12]&255,same=0;
            if(base>110){if(end==0 && y<h/15)continue;break;}
            for(int x=0;x<w;x+=2)if(Math.abs((data[start+x]&255)-base)<6)same+=2;
            if(same>w*.72){end=y+1;bad=0;}else if(++bad>3 && (end!=0 || y>=h/15))break;
        }
        return end>h/12?end:0;
    }
    void find(Mat image,int side){
        id=key=runner=0;best=next=0;panel=false;
        Mat mini=new Mat(),gray=new Mat(),tile=new Mat(),result=new Mat(),padded=new Mat();
        try{
            double ratio=Math.min(1,144.0/Math.max(image.cols(),image.rows()));
            int w=(int)Math.round(image.cols()*ratio),h=(int)Math.round(image.rows()*ratio);
            if(Math.min(w,h)<28)return;
            Imgproc.resize(image,mini,new Size(w,h),0,0,Imgproc.INTER_AREA);
            Imgproc.cvtColor(mini,gray,Imgproc.COLOR_RGB2GRAY);
            byte[] pixels=new byte[w*h];gray.get(0,0,pixels);
            int top=border(pixels,w,h,false),bottom=border(pixels,w,h,true);
            panel=top>0||bottom>0;
            for(double span=Math.min(w,h)*.41;span<=Math.max(w,h)*1.13;span*=1.09){
                int tw=(int)Math.round(w*18/span),th=(int)Math.round(h*18/span);
                if(Math.min(tw,th)<10)break;
                Imgproc.resize(gray,tile,new Size(tw,th),0,0,Imgproc.INTER_AREA);
                Mat edge=edges(tile);
                try{
                    if(top>0)zero(edge,0,(int)Math.ceil(top*th/(double)h)+1);
                    if(bottom>0)zero(edge,th-(int)Math.ceil(bottom*th/(double)h)-1,th);
                    Core.copyMakeBorder(edge,padded,6,6,6,6,Core.BORDER_CONSTANT,Scalar.all(0));
                    for(Ref ref:banks[side]){
                        if(ref.key==10217 || ref.key==10326)continue; // shared artwork
                        Imgproc.matchTemplate(padded,ref.tile,result,Imgproc.TM_CCORR_NORMED);
                        Core.MinMaxLocResult peak=Core.minMaxLoc(result);
                        double v=peak.maxVal;
                        // Normalizing a nearly flat patch amplifies noise.
                        if(v>=.50 && v>best){
                            Mat patch=padded.submat(new Rect((int)peak.maxLoc.x,(int)peak.maxLoc.y,SIZE,SIZE));
                            try{if(Core.norm(patch)<SIZE*6)v=0;}finally{patch.release();}
                        }
                        boolean same=key==ref.key;
                        if(v>best){
                            if(!same){next=best;runner=id;}
                            best=v;key=ref.key;id=ref.id;
                        }else if(!same&&v>next){next=v;runner=ref.id;}
                    }
                }finally{edge.release();}
            }
        }finally{mini.release();gray.release();tile.release();result.release();padded.release();}
    }
    private static void zero(Mat m,int a,int b){
        Mat rows=m.rowRange(Math.max(0,a),Math.min(m.rows(),b));
        try{rows.setTo(Scalar.all(0));}finally{rows.release();}
    }
}
