package io.github.lealk0.pokehelper.demo;

/** Find a compact, detailed outline inside a wider search region. No species priors. */
final class SpriteLocator {
    static final class Box {
        final int x,y,w,h,limit;
        Box(int x,int y,int w,int h,int limit){this.limit=limit;this.x=x;this.y=y;this.w=w;this.h=h;}
        double fraction(int width,int height){return Math.max(w,h)/(double)Math.min(width,height);}
    }

    static Box locate(byte[] gray,int width,int height) {
        if(width<24||height<24)return null;
        final int step=4,cols=(width+3)/step,rows=(height+3)/step;
        int[] density=new int[cols*rows],queue=new int[density.length];
        // A panel can have more edges than a tiny sprite. Discard the band
        // beyond an abrupt, nearly full-width horizontal boundary.
        int top=2,bottom=height-2;
        for(int y=2;y<height-2;y++){
            if(y>height*.23 && y<height*.69)continue;
            int up=0,down=0;
            for(int x=0;x<width;x++){
                int p=y*width+x;
                int delta=(gray[p+2*width]&255)-(gray[p-2*width]&255);
                if(delta>49)up++;
                if(delta< -49)down++;
            }
            if(Math.max(up,down)>width*.74){
                if(y<height*.5)top=y+3;
                else {bottom=y-2;break;}
            }
        }
        // Select the dark side of a high-contrast edge. Ignore flat shadows.
        for(int y=top;y<bottom;y++)for(int x=2;x<width-2;x++){
            int p=y*width+x,v=gray[p]&255;
            if(v>140)continue;
            int peak=Math.max(Math.max(gray[p-2]&255,gray[p+2]&255),
                              Math.max(gray[p-width*2]&255,gray[p+width*2]&255));
            if(peak-v>=51)density[(y/step)*cols+x/step]++;
        }
        // A long solid horizontal line is usually a menu or an HP bar.
        for(int y=0;y<rows;y++){
            int run=0;
            for(int x=0;x<=cols;x++){
                if(x<cols&&density[y*cols+x]>0){run++;continue;}
                if(run>=cols*.62)for(int j=x-run;j<x;j++)density[y*cols+j]=0;
                run=0;
            }
        }
        java.util.ArrayList<Box> groups=new java.util.ArrayList<>();
        double best=0;Box found=null;
        boolean[] used=new boolean[density.length];
        for(int i=0;i<density.length;i++){
            if(density[i]<2||used[i])continue;
            int n=1,count=0,l=cols,t=rows,r=0,b=0;
            queue[0]=i;used[i]=true;
            for(int j=0;j<n;j++){
                int k=queue[j],x=k%cols,y=k/cols;
                count+=density[k];
                l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y);
                for(int yy=Math.max(0,y-1);yy<=Math.min(rows-1,y+1);yy++)
                    for(int xx=Math.max(0,x-1);xx<=Math.min(cols-1,x+1);xx++){
                        int pos=yy*cols+xx;
                        if(!used[pos]&&density[pos]>=2){used[pos]=true;queue[n++]=pos;}
                    }
            }
            int w=r-l+1,h=b-t+1;
            if(n<7||count<25||w<3||h<3||w>3*h||h>3*w)continue;
            if((t+b+1.)/(2*rows)>.87 && w>=h*1.4)continue;
            double dx=(l+r+1.)/cols-1,dy=(t+b+1.)/rows-1;
            double score=(n+count*.15)/(1+dx*dx+dy*dy);
            Box region=new Box(l*step,t*step,w*step,h*step,bottom==height-2?height:bottom+2);
            groups.add(region);
            if(score>best){
                best=score;
                found=region;
            }
        }
        if(found==null)return null;
        // One sprite can have disconnected outlines (wings, ears, light midsection).
        int left=found.x,right=left+found.w,upper=found.y,lower=upper+found.h;
        for(Box other:groups){
            if(other==found)continue;
            int overlapX=Math.min(found.x+found.w,other.x+other.w)-Math.max(found.x,other.x);
            int overlapY=Math.min(found.y+found.h,other.y+other.h)-Math.max(found.y,other.y);
            if(overlapX<0||overlapY<0)continue;
            if(overlapX<Math.min(found.w,other.w)*.4&&overlapY<Math.min(found.h,other.h)*.4)continue;
            left=Math.min(left,other.x);right=Math.max(right,other.x+other.w);
            upper=Math.min(upper,other.y);lower=Math.max(lower,other.y+other.h);
        }
        return new Box(left,upper,right-left,lower-upper,found.limit);
    }
}
