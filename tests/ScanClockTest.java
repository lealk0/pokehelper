package io.github.lealk0.pokehelper.demo;

import java.nio.ByteBuffer;

// Deterministic timings, with row padding as on an Android ImageReader.
public class ScanClockTest {
    public static void main(String[] args) {
        ByteBuffer data=ByteBuffer.allocate(128*544);
        float[] b={0,0,.5f,.5f,.5f,.5f,1,1};
        ScanClock player=new ScanClock(), opponent=new ScanClock();
        for(int t=0;t<=200;t+=100) {
            assert player.shouldRead(data,544,128,128,b,0,t);
            assert opponent.shouldRead(data,544,128,128,b,4,t);
        }
        assert !opponent.shouldRead(data,544,128,128,b,4,300);
        for(int y=72;y<92;y++)for(int x=72;x<80;x++)data.putInt(y*544+x*4,-1);
        assert opponent.shouldRead(data,544,128,128,b,4,400);
        assert !player.shouldRead(data,544,128,128,b,0,400);
        opponent.busy=true;
        assert !opponent.shouldRead(data,544,128,128,b,4,500);
        opponent.busy=false;
        assert opponent.shouldRead(data,544,128,128,b,4,600);
        assert opponent.shouldRead(data,544,128,128,b,4,700);
        assert !opponent.shouldRead(data,544,128,128,b,4,800);
        opponent.textChanged();
        assert opponent.shouldRead(data,544,128,128,b,4,900);
        assert player.shouldRead(data,544,128,128,b,0,900);
        System.out.println("PASS adaptive per-side frame sampling");
    }
}
