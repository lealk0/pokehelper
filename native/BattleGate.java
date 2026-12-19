package io.github.lealk0.pokehelper.demo;

import java.nio.ByteBuffer;

/** One instance per capture configuration. No game-specific UI, palette or coordinates. */
final class BattleGate {
    static final int WAIT=0, LIVE=1, HOLD=2;
    static final int GRACE=5000;
    // A stable, non-dex token so a tie can cross the same temporal gate as
    // other readings without choosing a species or stopping the other side.
    static final int MEGA_CHOICE=-1;
    static boolean identicalMegas(int a,int fa,float first,int b,int fb,float second){
        if(first<.73f || second<.70f || Math.abs(first-second)>=.085f)return false;
        return (a==380 && fa==10062 && b==381 && fb==10063)
            || (a==381 && fa==10063 && b==380 && fb==10062);
    }
    private final int[] background=new int[32*20];
    private boolean initialized;
    private final long[] last={-1,-1};
    private final int[] repeats=new int[2];
    private long pendingAt=-1;
    private int visibility;
    private int state=WAIT;
    final int[] confirmed=new int[4];
    private final int[] candidate=new int[4];

    // Ignore both sprite areas and black borders. Scrolling, fades and large
    // effects usually change much of the rest of the image simultaneously.
    boolean moving(ByteBuffer data,int stride,int width,int height,float[] boxes){
        int changed=0,count=0;
        for(int y=0,k=0;y<20;y++)for(int x=0;x<32;x++,k++){
            float u=(x+.5f)/32,v=(y+.5f)/20;
            if(inside(boxes,8,u,v)||inside(boxes,12,u,v))continue;
            int p=(int)(height*v)*stride+4*(int)(width*u);
            int value=((data.get(p)&255)+2*(data.get(p+1)&255)+(data.get(p+2)&255))/4;
            int old=background[k];background[k]=value;
            if(value<12 && old<12)continue;
            count++;
            if(Math.abs(value-old)>32)changed++;
        }
        boolean result=initialized && count>=24 && changed*100>=38*count;
        initialized=true;
        return result;
    }
    private static boolean inside(float[] b,int i,float x,float y){
        return x>=b[i] && x<=b[i+2] && y>=b[i+1] && y<=b[i+3];
    }
    int delay(){return repeats[0]>0 || repeats[1]>0 || state!=WAIT ? 260 : 550;}
    // A sample is [player, opponent, player form, opponent form]. Null means
    // a scene transition. Refresh and expire each confirmed side independently.
    int step(int[] sample,long now){
        for(int i=0;i<2;i++){
            if(last[i]>=0 && now-last[i]>=GRACE){
                confirmed[i]=confirmed[i+2]=0;
                last[i]=-1;
            }
        }
        int mask=sample==null?0:(sample[0]!=0?1:0)|(sample[1]!=0?2:0);
        boolean entering=confirmed[0]==0 && confirmed[1]==0;
        boolean reset=now-pendingAt>1800 || (entering && visibility!=mask);
        visibility=mask;
        pendingAt=now;
        boolean replacingBoth=mask==3 && confirmed[0]!=0 && confirmed[1]!=0 &&
            sample[0]!=confirmed[0] && sample[1]!=confirmed[1];
        boolean holding=false;
        for(int i=0;i<2;i++){
            if((mask&(1<<i))==0){
                repeats[i]=0;
                holding|=confirmed[i]!=0;
                continue;
            }
            int id=sample[i],form=sample[i+2];
            if(id==confirmed[i]){
                last[i]=now;
                if(form==0 || form==confirmed[i+2]){
                    repeats[i]=0;
                    continue;
                }
            }
            if(reset || candidate[i]!=id || candidate[i+2]!=form)repeats[i]=0;
            candidate[i]=id;candidate[i+2]=form;
            // A lone sprite needs more evidence to start a battle.
            int needed=entering?(mask==3?2:4):(replacingBoth?4:3);
            if(++repeats[i]>=needed){
                confirmed[i]=id;confirmed[i+2]=form;
                last[i]=now;repeats[i]=0;
            }else holding|=confirmed[i]!=0;
        }
        if(confirmed[0]==0 && confirmed[1]==0)return state=WAIT;
        return state=holding?HOLD:LIVE;
    }
}
