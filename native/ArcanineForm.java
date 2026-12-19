package io.github.lealk0.pokehelper.demo;

import java.util.Arrays;

/** Compare several coat colors under ONE shared tint and contrast change.
 * Inputs are RGB. A single patch of orange or gray is insufficient. */
final class ArcanineForm {
    static final int KANTO=59, HISUI=10230;
    // Mane, markings, highlights, shadow, outline. Includes both shiny palettes.
    private static final int[][] COATS={
        {KANTO,0xd5a48b,0xc5525a,0xffdeac,0x624120,0x101010},
        {KANTO,0xc6a573,0xbd6b52,0xe7ce9c,0x634221,0x101010},
        {KANTO,0xd5bd94,0xb49c00,0xf6e6bd,0x5a4a10,0x101010},
        {HISUI,0x576460,0xaa2822,0x828e85,0x242f2f,0x101010},
        {HISUI,0x576460,0xb57e00,0x828e85,0x242f2f,0x101010},
        {HISUI,0x737373,0xd62952,0xff524a,0x404040,0x101010},
        {HISUI,0x737373,0xb69e00,0xe7d72c,0x404040,0x101010}
    };
    private final int[] counts=new int[4096], frequent=new int[40];
    private static int channel(int bin,int shift){return ((bin>>shift)&15)*16+8;}
    private static int rgb(int c,int shift){return (c>>shift)&255;}

    private final float[][] templates=new float[14][256];
    private final int[] sides=new int[14],forms=new int[14];
    private float kantoPeak,hisuiPeak;
    void load(java.io.InputStream stream)throws java.io.IOException{
        try(java.io.BufferedReader reader=new java.io.BufferedReader(new java.io.InputStreamReader(stream,"UTF-8"))){
            for(int i=0;i<templates.length;i++){
                String[] cols=reader.readLine().split(" ");
                if(cols.length!=258)throw new java.io.IOException("Arcanine index");
                sides[i]=Integer.parseInt(cols[0]);forms[i]=Integer.parseInt(cols[1]);
                float sum=0;
                for(int j=0;j<256;j++){
                    float value=Float.parseFloat(cols[j+2]);
                    templates[i][j]=value;sum+=value*value;
                }
                float norm=(float)Math.sqrt(sum);
                for(int j=0;j<256;j++)templates[i][j]/=norm;
            }
        }
    }
    void reset(){kantoPeak=hisuiPeak=0;}
    void observe(float[][] features,int side){
        for(int i=0;i<templates.length;i++)if(sides[i]==side){
            for(float[] view:features){
                float dot=0;
                for(int j=0;j<256;j++)dot+=view[j]*templates[i][j];
                if(forms[i]==KANTO)kantoPeak=Math.max(kantoPeak,dot);
                else hisuiPeak=Math.max(hisuiPeak,dot);
            }
        }
    }
    int strongShape(){
        if(Math.max(kantoPeak,hisuiPeak)<.72f || Math.abs(kantoPeak-hisuiPeak)<.09f)return 0;
        return kantoPeak>hisuiPeak?KANTO:HISUI;
    }

    int identify(byte[] pixels){
        Arrays.fill(counts,0);
        for(int p=0;p<pixels.length;p+=3){
            int k=((pixels[p]&240)<<4)|(pixels[p+1]&240)|((pixels[p+2]&255)>>4);
            counts[k]++;
        }
        int n=0;
        for(int i=0;i<counts.length;i++){
            if(counts[i]<4)continue;
            int pos=n;
            while(pos>0 && counts[frequent[pos-1]]<counts[i]){
                if(pos<frequent.length)frequent[pos]=frequent[pos-1];
                pos--;
            }
            if(pos<frequent.length)frequent[pos]=i;
            n=Math.min(n+1,frequent.length);
        }
        int kanto=0,hisui=0;
        for(int[] coat:COATS){
            for(int a=0;a<n && counts[frequent[a]]>=12;a++){
                int anchor=frequent[a];
                for(int scale=60;scale<=110;scale+=10){
                    int r=channel(anchor,8)-rgb(coat[1],16)*scale/100;
                    int g=channel(anchor,4)-rgb(coat[1],8)*scale/100;
                    int b=channel(anchor,0)-rgb(coat[1],0)*scale/100;
                    int bound=Math.max(24,265-scale*2);
                    if(Math.min(r,Math.min(g,b))< -30 || Math.max(r,Math.max(g,b))>bound)continue;
                    int score=0;
                    for(int j=2;j<coat.length;j++){
                        int x=r+rgb(coat[j],16)*scale/100;
                        int y=g+rgb(coat[j],8)*scale/100;
                        int z=b+rgb(coat[j],0)*scale/100;
                        int best=0;
                        for(int i=0;i<n;i++){
                            int bin=frequent[i];
                            if(bin==anchor)continue;
                            int dr=channel(bin,8)-x,dg=channel(bin,4)-y,db=channel(bin,0)-z;
                            int d=dr*dr+dg*dg+db*db;
                            if(d<625)best=Math.max(best,100-d/10);
                        }
                        if(j==2 && best==0)break;
                        score+=best;
                    }
                    if(coat[0]==KANTO)kanto=Math.max(kanto,score);
                    else hisui=Math.max(hisui,score);
                }
            }
        }
        if(Math.max(kanto,hisui)<238 || Math.abs(kanto-hisui)<38)return 0;
        return kanto>hisui?KANTO:HISUI;
    }
}
