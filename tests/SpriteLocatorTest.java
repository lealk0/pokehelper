package io.github.lealk0.pokehelper.demo;
import java.util.Arrays;

public class SpriteLocatorTest {
    static final int W=208,H=160;
    static void rect(byte[] gray,int x,int y,int w,int h,int value){
        for(int i=y;i<y+h;i++)Arrays.fill(gray,i*W+x,i*W+x+w,(byte)value);
    }
    public static void main(String[] args){
        byte[] scene=new byte[W*H];
        Arrays.fill(scene,(byte)192);
        assert SpriteLocator.locate(scene,W,H)==null;
        rect(scene,0,130,W,30,30);
        for(int i=0;i<8;i++)rect(scene,8+i*9,138,5,12,239);
        assert SpriteLocator.locate(scene,W,H)==null : "menu mistaken for a small sprite";
        for(int size:new int[]{18,34,70}){
            byte[] g=scene.clone();
            int x=130-size/2,y=119-size;
            rect(g,x,y,size,size,24);
            rect(g,x+3,y+3,size-6,size-6,234);
            SpriteLocator.Box b=SpriteLocator.locate(g,W,H);
            assert b!=null;
            assert Math.abs(b.x+b.w*.5-130)<=4 && Math.abs(b.y+b.h*.5-(y+size*.5))<=4;
            assert Math.abs(size-b.w)<=8 && Math.abs(size-b.h)<=8;
        }
        // The outline breaks across a bright stripe, but the two halves overlap vertically.
        byte[] wings=scene.clone();
        rect(wings,46,30,28,58,25);
        rect(wings,74,30,10,12,25);
        rect(wings,81,60,30,56,25);
        rect(wings,68,100,18,12,25);
        SpriteLocator.Box joined=SpriteLocator.locate(wings,W,H);
        assert joined!=null && joined.w>=65 && joined.h>=86;
        assert SpriteLocator.locate(new byte[100],10,10)==null;
    }
}
