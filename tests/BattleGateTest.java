package io.github.lealk0.pokehelper.demo;
import java.nio.ByteBuffer;
import static io.github.lealk0.pokehelper.demo.BattleGate.*;

public class BattleGateTest {
    static int[] pair(int p,int o){return new int[]{p,o,0,0};}
    public static void main(String[] args){
        BattleGate g=new BattleGate();
        for(int i=0;i<20;i++)assert g.step(pair(25,i%2==0?0:7),i*300)==WAIT;
        assert g.step(pair(380,146),6100)==WAIT;
        assert g.step(pair(380,146),6400)==LIVE;
        assert g.step(null,6800)==HOLD;
        assert g.step(pair(0,146),10900)==HOLD;
        assert g.confirmed[0]==380;
        assert g.step(pair(380,146),11100)==LIVE;
        assert g.step(pair(492,146),11400)==HOLD;
        assert g.step(pair(492,146),11700)==HOLD;
        assert g.step(pair(492,146),12000)==LIVE;
        assert g.confirmed[0]==492;
        for(int i=1;i<=3;i++)assert g.step(new int[]{492,146,0,10171},12000+300*i)==(i==3?LIVE:HOLD);
        assert g.confirmed[3]==10171;
        for(int i=1;i<=3;i++)assert g.step(pair(4,5),12900+i*300)==HOLD;
        assert g.step(null,18000)==WAIT;
        assert g.confirmed[0]==0 && g.confirmed[1]==0;
        g=new BattleGate();
        for(int i=0;i<2;i++)g.step(new int[]{59,146,10230,10171},i*300);
        for(int i=2;i<5;i++)g.step(pair(59,6),i*300);
        assert g.confirmed[0]==59 && g.confirmed[2]==10230;
        assert g.confirmed[1]==6 && g.confirmed[3]==0;
        for(int[] dim:new int[][]{{256,192},{320,240},{720,1280},{1920,1080}}){
            int w=dim[0],h=dim[1],stride=w*4+16;
            float[] b={0,0,0,0,0,0,0,0,0,0,.5f,.5f,.5f,.5f,1,1};
            ByteBuffer pixels=ByteBuffer.allocate(h*stride);
            g=new BattleGate();
            assert !g.moving(pixels,stride,w,h,b);
            for(int y=0;y<h/2;y++)for(int x=0;x<w/2;x++)pixels.putInt(y*stride+4*x,-1);
            assert !g.moving(pixels,stride,w,h,b);
            for(int i=0;i<stride*h;i++)pixels.put(i,(byte)200);
            assert g.moving(pixels,stride,w,h,b);
            assert !g.moving(pixels,stride,w,h,b);
        }
        System.out.println("PASS battle gate and custom crops");
    }
}
