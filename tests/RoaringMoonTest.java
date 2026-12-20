package io.github.lealk0.pokehelper.demo;

public class RoaringMoonTest {
    static final int W=320,H=210;
    static void marks(byte[] data,int color,int dx,int... points){
        for(int i=0;i<points.length;i+=2){
            for(int y=-6;y<=6;y++)for(int x=-6;x<=6;x++){
                int pos=3*((points[i+1]+y)*W+points[i]+x+dx);
                data[pos]=(byte)(color>>16);
                data[pos+1]=(byte)(color>>8);
                data[pos+2]=(byte)color;
            }
        }
    }
    public static void main(String[] args){
        RoaringMoon m=new RoaringMoon(W*H);
        for(int dx:new int[]{0,16}){
            byte[] data=new byte[3*W*H];
            java.util.Arrays.fill(data,(byte)160);
            marks(data,0xac1837,dx,23,54,37,81,213,59,216,89,219,113,52,116,138,152,30,65,220,75,68,99,193,102,51,83);
            marks(data,0x60dadd,dx,95,57,107,49,43,110,30,121,149,81,166,96,99,147,152,142);
            marks(data,0x34759c,dx,91,88,106,87,118,88,131,86);
            marks(data,0x26212a,dx,62,138,72,143,169,136,186,150,118,141);
            assert !m.matches(data,W,H);
            marks(data,0xf6c124,dx,105,120,90,114,118,113,98,123,112,123);
            assert m.matches(data,W,H);
            java.util.Arrays.fill(data,(byte)0);
            assert !m.matches(data,W,H);
        }
    }
}
