package io.github.lealk0.pokehelper.demo;

import java.nio.ByteBuffer;
import org.opencv.core.CvType;
import org.opencv.core.Mat;
import org.opencv.imgproc.Imgproc;

final class SpriteCrop {
    static Mat rgb(ByteBuffer plane,int stride,int x,int y,int w,int h){
        ByteBuffer view=plane.duplicate();
        view.position(y*stride+4*x);
        Mat rgba=new Mat(h,w,CvType.CV_8UC4,view.slice(),stride);
        Mat rgb=new Mat();
        try{
            Imgproc.cvtColor(rgba,rgb,Imgproc.COLOR_RGBA2RGB);
            return rgb;
        }catch(RuntimeException e){
            rgb.release();
            throw e;
        }finally{rgba.release();}
    }
}
