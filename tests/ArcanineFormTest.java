package io.github.lealk0.pokehelper.demo;
import java.io.FileInputStream;

public class ArcanineFormTest {
    private static byte[] patches(int[] palette,int contrast,int r,int g,int b){
        byte[] p=new byte[64*64*3];
        int[] tint={r,g,b};
        for(int i=0;i<4096;i++){
            int c=palette[i%palette.length];
            for(int j=0;j<3;j++)
                p[3*i+j]=(byte)((((c>>(16-8*j))&255)*contrast+tint[j]*(100-contrast))/100);
        }
        return p;
    }
    public static void main(String[] args)throws Exception{
        ArcanineForm model=new ArcanineForm();
        model.load(new FileInputStream("native/models/arcanine.txt"));
        int[][] coats={
            {0xd5a48b,0xc5525a,0xffdeac,0x624120,0x101010},
            {0x576460,0xaa2822,0x828e85,0x242f2f,0x101010},
            {0xc6a573,0xbd6b52,0xe7ce9c,0x634221,0x101010},
            {0x576460,0xb57e00,0x828e85,0x242f2f,0x101010},
            {0xd5bd94,0xb49c00,0xf6e6bd,0x5a4a10,0x101010},
            {0x737373,0xd62952,0xff524a,0x404040,0x101010}
        };
        for(int i=0;i<coats.length;i++){
            int expected=i%2==0?59:10230;
            for(int[] t:new int[][]{{100,0,0,0},{71,166,43,206},{78,252,85,32},{75,70,150,240}}){
                int result=model.identify(patches(coats[i],t[0],t[1],t[2],t[3]));
                assert result==expected : i+" contrast "+t[0]+" got "+result;
            }
        }
        assert model.identify(new byte[64*64*3])==0;
        assert model.identify(patches(new int[]{0xd5a48b,0x576460},100,0,0,0))==0;
        System.out.println("PASS Arcanine contrast, forms and shiny coats");
    }
}
