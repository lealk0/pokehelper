package io.github.lealk0.pokehelper.demo;

final class RoaringMoon {
    // Upright Roaring Moon: the upper half of the wings can be off-screen.
    // Use the gold chest bands as anchors. Offsets are relative to the bands,
    // independent of the frame, background, text and opponent's coordinates.
    private static final int[][] MARKS={
        {-164,-127,-138,-74,213,-115,221,-61,226,-12,-106,-8,65,64}, // red wings and tail
        {-20,-126,3,-141,-123,-19,-151,1,88,-77,121,-47,-13,55,94,44}, // cyan horns and limbs
        {-28,-64,1,-65,26,-63,52,-68}, // blue shoulders
        {-85,35,-66,47,128,31,161,59,26,43}, // dark feathers
        {-29,-12,26,-13,-15,5,14,6} // gold chevrons
    };
    private final byte[] labels;
    private int width,height;
    RoaringMoon(int maxPixels){labels=new byte[maxPixels];}
    private static int colorGroup(int r,int g,int b){
        if(r-g>65 && r-b>7 && b>=g-12 && r>136)return 1;
        if((g-r>62 || (g-r>24 && g>b+3)) && b-r>26 && g>145 && Math.abs(g-b)<68)return 2;
        if(b-r>9 && g-r>0 && b>100 && b-g>5 && g<162)return 3;
        if(Math.max(r,Math.max(g,b))<114)return 4;
        if(r-b>78 && g-b>48 && r>164 && g>119)return 5;
        return 0;
    }
    private boolean patch(int x,int y,int d,int group){
        if(x<d||x>=width-d||y<d||y>=height-d)return false;
        int pos=y*width+x;
        return labels[pos]==group || labels[pos+d]==group || labels[pos-d]==group ||
               labels[pos+d*width]==group || labels[pos-d*width]==group;
    }
    boolean matches(byte[] rgb,int width,int height){
        if(width<24||height<24)return false;
        this.width=width;this.height=height;
        int n=width*height,redCount=0,cyanCount=0,goldCount=0;
        for(int i=0,j=0;i<n;i++){
            int group=colorGroup(rgb[j++]&255,rgb[j++]&255,rgb[j++]&255);
            labels[i]=(byte)group;
            if(group==1)redCount++;
            if(group==2)cyanCount++;
            if(group==5)goldCount++;
        }
        if(redCount<n/50||cyanCount<n/180||goldCount<5||goldCount>n/12)return false;
        int stride=Math.max(1,Math.min(width,height)/140);
        for(int y=0;y<height;y+=stride)for(int x=0;x<width;x+=stride){
            if(labels[y*width+x]!=5)continue;
            for(float s=.15f;s*300<=width*1.3f && s*180<=height;s*=1.1f){
                int d=Math.max(1,Math.round(s*9));
                if(!patch(x,y-Math.round(s*64),d,3))continue;
                int total=0;
                for(int k=0;k<MARKS.length;k++){
                    int[] points=MARKS[k];
                    int hits=0;
                    for(int a=0;a<points.length;a+=2)
                        if(patch(x+Math.round(points[a]*s),y+Math.round(points[a+1]*s),d,k+1))hits++;
                    if(hits<points.length/4){total=0;break;}
                    total+=hits;
                }
                if(total>=22)return true;
            }
        }
        return false;
    }
}
