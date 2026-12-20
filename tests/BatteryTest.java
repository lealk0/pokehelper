package io.github.lealk0.pokehelper.demo;

import java.nio.ByteBuffer;

public class BatteryTest {
    static final int W=320,H=240,STRIDE=W*4+24;
    static final float[] BOX={0,0,0,0,0,0,0,0,0,.5f,.5f,1,.5f,0,1,.5f};
    static final ByteBuffer pixels=ByteBuffer.allocateDirect(H*STRIDE);
    static void rect(int x,int y,int w,int h,int color){
        for(int j=y;j<y+h;j++)for(int i=x;i<x+w;i++)pixels.putInt(j*STRIDE+4*i,color);
    }
    static int mask(BattleGate g,long now){
        return g.readMask(pixels,STRIDE,W,H,BOX,now);
    }
    static void measure(int mode){
        BattleGate g=new BattleGate();
        int calls=0;
        int[] pair=mode==0?new int[4]:new int[]{26,59,10100,59};
        for(int t=0;t<60000;t+=g.delay()){
            rect(0,0,W,H,0x224433ff);
            if(mode>0)rect(50,150,60,60,0xffaa33ff);
            if(mode>0)rect(mode==2?180+(t/260%2)*15:180,25,60,60,0xcc4444ff);
            int m=mask(g,t);
            calls+=Integer.bitCount(m);
            if(m!=0)g.step(pair,t,m);
            if(t>=260 && mode>0)assert g.confirmed[0]==26 && g.confirmed[1]==59;
        }
        System.out.println("mode "+mode+" calls/min="+calls);
        assert calls<=(mode==0?76:120);
    }
    public static void main(String[] args){
        for(int mode=0;mode<=2;mode++)measure(mode);
        BattleGate g=new BattleGate();
        int[] p={26,59,10100,59};
        for(int t=0;t<=260;t+=260){
            assert mask(g,t)==3;
            g.step(p,t,3);
        }
        assert mask(g,520)==0;
        rect(175,15,115,94,0x2288ffff);
        p[1]=1005;p[3]=0;
        for(int t=780;t<=1300;t+=260){
            int m=mask(g,t);
            assert m==(t==1300?3:2);
            g.step(p,t,m);
            assert g.confirmed[1]==(t==1300?1005:59);
        }
        assert g.confirmed[2]==10100;
        assert mask(g,1560)==0;
        g.step(null,1820);
        assert mask(g,2080)==3;
        g.step(p,2080,3);
        // A change too small for the probe still gets a periodic full scan.
        rect(180,18,3,3,0xffffffff);
        assert mask(g,2340)==0;
        assert mask(g,3120)==3;
        g.step(new int[]{0,1005,0,0},3120,3);
        assert mask(g,3380)==1;
        assert g.confirmed[0]==26;
        g.step(null,9000);
        assert g.confirmed[0]==0 && g.confirmed[1]==0;
        assert mask(g,9260)==3;
    }
}
