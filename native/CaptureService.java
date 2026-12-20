package io.github.lealk0.pokehelper.demo;

import android.app.*;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.*;
import android.hardware.display.*;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.*;
import android.os.*;
import android.util.*;
import android.view.Display;
import com.getcapacitor.JSObject;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.*;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayOutputStream;
import java.util.concurrent.Executor;

// One consent session. Only the two name crops enter the bundled text model.
public final class CaptureService extends Service {
    static volatile boolean active;
    private static volatile float[] boxes;
    private static volatile boolean wantPreview;
    private static String preview="",error="",player="",opponent="";
    private static int serial,scene=-1;
    private static final int[] revisions=new int[2];
    private static final long[] timestamps=new long[2];
    private static void resetSides(){
        scene=-1;
        revisions[0]=revisions[1]=0;
        timestamps[0]=timestamps[1]=SystemClock.elapsedRealtime();
    }
    private static String left="",right="";
    private static long last;
    static synchronized void begin(){
        end(""); active=true; wantPreview=true; last=SystemClock.elapsedRealtime();
    }
    static synchronized void end(String reason){
        active=false; boxes=null; wantPreview=false;
        left=right=preview=player=opponent=""; serial=0; resetSides(); error=reason;
    }
    static synchronized void configure(float[] coords){
        boxes=coords; left=right=player=opponent=preview=""; wantPreview=false;
        last=SystemClock.elapsedRealtime(); serial=0; resetSides();
    }
    static synchronized void requestPreview(){
        boxes=null; left=right=player=opponent=preview=""; wantPreview=true; serial=0; resetSides();
        last=SystemClock.elapsedRealtime();
    }
    static synchronized JSObject snapshot(int seenPlayer,int seenRival){
        JSObject r=new JSObject();
        r.put("active",active);r.put("error",error);r.put("seq",serial);
        r.put("scene",scene);
        r.put("age",SystemClock.elapsedRealtime()-last);
        long now=SystemClock.elapsedRealtime();
        r.put("pSeq",revisions[0]);r.put("oSeq",revisions[1]);
        r.put("pAge",now-timestamps[0]);r.put("oAge",now-timestamps[1]);
        if(seenPlayer!=revisions[0]){r.put("left",left);r.put("player",player);}
        if(seenRival!=revisions[1]){r.put("right",right);r.put("opponent",opponent);}
        if(!preview.isEmpty()){r.put("preview",preview);preview="";}
        return r;
    }
    private static synchronized void publish(float[] config,int side,String text,String sprite,ScanClock clock){
        if(!active||config!=boxes)return;
        if(side==1){
            if(!opponent.equals(text))clock.textChanged();
            opponent=text;right=sprite;
        }else{
            if(!player.equals(text))clock.textChanged();
            player=text;left=sprite;
        }
        revisions[side]++;serial++;
        timestamps[side]=last=SystemClock.elapsedRealtime();
    }
    private static synchronized void sendPreview(String data){
        if(active&&wantPreview){preview=data;wantPreview=false;}
    }
    private final Handler main=new Handler(Looper.getMainLooper());
    private HandlerThread thread;
    private Handler worker;
    private ImageReader reader;
    private VirtualDisplay virtual;
    private MediaProjection projection;
    private TextRecognizer recognizer;
    private Bitmap frame;
    private PokeVision vision;
    private BattleGate gate;
    private final int[] pair=new int[4];
    private ScanClock[] clocks;
    private float[] current;
    private boolean scheduled;
    private int width,height;
    private long next;
    private volatile boolean closed;
    private final MediaProjection.Callback callback=new MediaProjection.Callback(){
        @Override public void onStop(){finish("");}
    };
    @Override public IBinder onBind(Intent i){return null;}
    private void finish(String reason){
        if(closed)return;
        end(reason);stopSelf();
    }
    @Override public int onStartCommand(Intent intent,int flags,int id){
        if(intent==null||"stop".equals(intent.getAction())||!active){
            finish("");return START_NOT_STICKY;
        }
        try{
            NotificationManager nm=getSystemService(NotificationManager.class);
            nm.createNotificationChannel(new NotificationChannel("battle","PokeHelper 2D",NotificationManager.IMPORTANCE_LOW));
            PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,CaptureService.class)
                .setAction("stop"),PendingIntent.FLAG_IMMUTABLE|PendingIntent.FLAG_UPDATE_CURRENT);
            int language=intent.getIntExtra("language",0);
            String status=language==2?"Captura de tela ativa":language==1?"Screen capture active":"Captura activa";
            String stopLabel=language==2?"Parar":language==1?"Stop":"Detener";
            Notification n=new Notification.Builder(this,"battle").setSmallIcon(getApplicationInfo().icon)
                .setContentTitle("PokeHelper · 2D").setContentText(status)
                .setOngoing(true).addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,stopLabel,stop).build()).build();
            startForeground(52,n,ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            Intent token=intent.getParcelableExtra("token");
            projection=getSystemService(MediaProjectionManager.class).getMediaProjection(Activity.RESULT_OK,token);
            projection.registerCallback(callback,main);
            DisplayMetrics dm=new DisplayMetrics();
            getSystemService(DisplayManager.class).getDisplay(Display.DEFAULT_DISPLAY).getRealMetrics(dm);
            float scale=Math.min(1f,1920f/Math.max(dm.widthPixels,dm.heightPixels));
            width=Math.round(dm.widthPixels*scale);height=Math.round(dm.heightPixels*scale);
            thread=new HandlerThread("PokeHelperOCR"); thread.start();worker=new Handler(thread.getLooper());
            recognizer=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            reader=ImageReader.newInstance(width,height,PixelFormat.RGBA_8888,3);
            reader.setOnImageAvailableListener(this::receive,worker);
            virtual=projection.createVirtualDisplay("Battle",width,height,dm.densityDpi,
                DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,reader.getSurface(),null,worker);
            if(virtual==null)finish("capture");
        }catch(RuntimeException ex){finish("capture");}
        return START_NOT_STICKY;
    }
    private void receive(ImageReader input){
        if(closed||scheduled)return;
        long now=SystemClock.elapsedRealtime();
        if(!wantPreview&&boxes!=null&&now<next){
            scheduled=true;
            worker.postDelayed(()->{scheduled=false;receive(input);},next-now);
            return;
        }
        try(Image image=input.acquireLatestImage()){
            float[] config=boxes;
            if(!active||image==null||(!wantPreview&&config==null))return;
            Image.Plane plane=image.getPlanes()[0];
            if(plane.getPixelStride()!=4){main.post(()->finish("frame"));return;}
            boolean rival=false,mine=false;
            int mask=0;
            if(config!=null&&!wantPreview){
                if(current!=config){
                    clocks=new ScanClock[]{new ScanClock(),new ScanClock()};
                    gate=new BattleGate();
                    current=config;
                }
                next=now+ScanClock.PROBE_MS;
                mask=(int)config[16];
                if((mask&32)!=0){
                    next=now+260;
                    if(gate.moving(plane.getBuffer(),plane.getRowStride(),width,height,config)){
                        reportScene(config,null,now,3);
                        return;
                    }
                    int fresh=gate.readMask(plane.getBuffer(),plane.getRowStride(),width,height,config,now);
                    if(fresh==0){next=now+gate.delay();return;}
                    mine=(fresh&1)!=0;
                    rival=(fresh&2)!=0;
                }else{
                if((mask&16)!=0)next=now+260;
                rival=clocks[1].shouldRead(plane.getBuffer(),plane.getRowStride(),width,height,config,(mask&2)!=0?4:12,now);
                mine=clocks[0].shouldRead(plane.getBuffer(),plane.getRowStride(),width,height,config,(mask&1)!=0?0:8,now);
                if(!rival&&!mine)return;
                }
            }
            if((mask&16)!=0){
                try{
                    if(vision==null){
                        System.loadLibrary("opencv_java4");
                        org.opencv.core.Core.setNumThreads(2);
                        vision=new PokeVision(name->getAssets().open(name));
                    }
                    if(rival)identify(config,1,plane);
                    if(mine)identify(config,0,plane);
                    if((mask&32)!=0)reportScene(config,pair,now,(mine?1:0)|(rival?2:0));
                }catch(Exception|LinkageError failure){
                    Log.e("PokeVision","Local inference failed",failure);
                    main.post(()->finish("ai"));
                }
                return;
            }
            int stride=plane.getRowStride()/4;
            if(frame==null||frame.getWidth()!=stride)frame=Bitmap.createBitmap(stride,height,Bitmap.Config.ARGB_8888);
            frame.copyPixelsFromBuffer(plane.getBuffer());
            if(wantPreview){
                int w=Math.min(960,width);
                Bitmap shot=Bitmap.createBitmap(w,Math.max(1,height*w/width),Bitmap.Config.ARGB_8888);
                new Canvas(shot).drawBitmap(frame,new Rect(0,0,width,height),new Rect(0,0,w,shot.getHeight()),null);
                ByteArrayOutputStream buf=new ByteArrayOutputStream();
                shot.compress(Bitmap.CompressFormat.JPEG,85,buf);shot.recycle();
                sendPreview("data:image/jpeg;base64,"+Base64.encodeToString(buf.toByteArray(),Base64.NO_WRAP));return;
            }
            if(config==null)return;
            if(rival)submit(config,mask,1);
            if(mine)submit(config,mask,0);
        }catch(RuntimeException ex){main.post(()->finish("frame"));}
    }
    private void reportScene(float[] config,int[] sample,long now,int fresh){
        int result=gate.step(sample,now,fresh);
        next=now+gate.delay();
        synchronized(CaptureService.class){
            if(!active||config!=boxes)return;
            scene=result;
            for(int i=0;i<2;i++)
                publish(config,i,Integer.toString(gate.confirmed[i]),Integer.toString(gate.confirmed[i+2]),clocks[i]);
        }
    }
    private void identify(float[] config,int side,Image.Plane plane) throws Exception {
        if(closed||!active||config!=boxes)return;
        int i=8+4*side;
        int x=Math.round(width*config[i]),y=Math.round(height*config[i+1]);
        int w=Math.round(width*config[i+2])-x,h=Math.round(height*config[i+3])-y;
        // Borrow the RGBA plane only while the Image is open. Convert the
        // selected rectangle directly, respecting Android row padding.
        org.opencv.core.Mat mat=SpriteCrop.rgb(plane.getBuffer(),plane.getRowStride(),x,y,w,h);
        try{
            int id=vision.classify(mat,side);
            if(((int)config[16]&32)!=0){
                pair[side]=id;pair[side+2]=vision.style();
            }else publish(config,side,Integer.toString(id),Integer.toString(vision.style()),clocks[side]);
        }finally{mat.release();}
    }
    private void submit(float[] config,int mask,int side){
        ScanClock clock=clocks[side];
        clock.busy=true;
        String sprite=(mask&(4<<side))!=0?sample(config,8+side*4):"";
        Bitmap text=(mask&(1<<side))!=0?crop(config,side*4):null;
        scan(text,value->{
            clock.busy=false;
            publish(config,side,value,sprite,clock);
        });
    }
    private String sample(float[] b,int i){
        Rect src=new Rect((int)(width*b[i]),(int)(height*b[i+1]),(int)(width*b[i+2]),(int)(height*b[i+3]));
        Bitmap small=Bitmap.createBitmap(64,64,Bitmap.Config.ARGB_8888);
        new Canvas(small).drawBitmap(frame,src,new Rect(0,0,64,64),new Paint(Paint.FILTER_BITMAP_FLAG));
        int[] pixels=new int[4096];
        small.getPixels(pixels,0,64,0,0,64,64);
        small.recycle();
        byte[] rgb=new byte[12288]; int j=0;
        for(int px:pixels){
            rgb[j++]=(byte)(px>>16);rgb[j++]=(byte)(px>>8);rgb[j++]=(byte)px;
        }
        return Base64.encodeToString(rgb,Base64.NO_WRAP);
    }
    private Bitmap crop(float[] b,int i){
        Rect src=new Rect((int)(width*b[i]),(int)(height*b[i+1]),(int)(width*b[i+2]),(int)(height*b[i+3]));
        float zoom=Math.min(4f,Math.min(1152f/src.width(),240f/src.height()));
        int w=Math.max(1,Math.round(src.width()*zoom)),h=Math.max(1,Math.round(src.height()*zoom));
        Bitmap result=Bitmap.createBitmap(w+16,h+16,Bitmap.Config.ARGB_8888);
        Canvas canvas=new Canvas(result);canvas.drawColor(Color.WHITE);
        Paint paint=new Paint();paint.setFilterBitmap(false);
        ColorMatrix gray=new ColorMatrix();gray.setSaturation(0);
        paint.setColorFilter(new ColorMatrixColorFilter(gray));
        canvas.drawBitmap(frame,src,new Rect(8,8,w+8,h+8),paint);return result;
    }
    private void scan(Bitmap bitmap,java.util.function.Consumer<String> done){
        if(bitmap==null){done.accept("");return;}
        if(closed||!active){bitmap.recycle();return;}
        Executor executor=r->worker.post(r);
        recognizer.process(InputImage.fromBitmap(bitmap,0)).addOnCompleteListener(executor,task->{
            bitmap.recycle();
            if(closed||!active)return;
            if(!task.isSuccessful()){done.accept("");return;}
            String value=task.getResult().getText();
            done.accept(value.substring(0,Math.min(value.length(),160)));
        });
    }
    @Override public void onDestroy(){
        closed=true;if(active)end("");
        if(virtual!=null)virtual.release();
        if(projection!=null){projection.unregisterCallback(callback);projection.stop();}
        if(reader!=null)reader.setOnImageAvailableListener(null,null);
        if(worker!=null)worker.post(()->{
            if(vision!=null)vision.close();
            if(reader!=null)reader.close();
            if(recognizer!=null)recognizer.close();
            if(frame!=null)frame.recycle();
            thread.quitSafely();
        });
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
