package io.github.lealk0.pokehelper.demo;

import java.nio.ByteBuffer;

// Worker-thread state, one instance per side. Probe sparse pixels without
// copying the entire display. Only submit crops when they need a new reading.
final class ScanClock {
    static final int PROBE_MS=100;
    private final int[] previous=new int[48*16];
    private int rapid;
    private long due;
    private boolean initialized;
    boolean busy;

    boolean shouldRead(ByteBuffer pixels,int stride,int width,int height,
                       float[] boxes,int index,long now) {
        if(busy)return false;
        int x0=(int)(width*boxes[index]), y0=(int)(height*boxes[index+1]);
        int w=(int)(width*boxes[index+2])-x0,h=(int)(height*boxes[index+3])-y0;
        int changed=0;
        for(int y=0,k=0;y<16;y++){
            int offset=(y0+h*(2*y+1)/32)*stride;
            for(int x=0;x<48;x++,k++){
                int p=offset+4*(x0+w*(2*x+1)/96);
                int value=((pixels.get(p)&255)+2*(pixels.get(p+1)&255)+(pixels.get(p+2)&255))/4;
                if(Math.abs(previous[k]-value)>26)changed++;
                previous[k]=value;
            }
        }
        if(!initialized||changed>=(index<8?4:32)){
            initialized=true;
            rapid=3;
            due=now;
        }
        if(now<due)return false;
        if(rapid>0)rapid--;
        due=now+(rapid>0?PROBE_MS:650);
        return true;
    }
    void textChanged(){rapid=2;due=0;}
}
