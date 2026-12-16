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
    private static int serial;
    private static String left="",right="";
    private static long last;
    static synchronized void begin(){
        end(""); active=true; wantPreview=true; last=SystemClock.elapsedRealtime();
    }
    static synchronized void end(String reason){
        active=false; boxes=null; wantPreview=false;
        left=right=preview=player=opponent=""; serial=0; error=reason;
    }
    static synchronized void configure(float[] coords){
        boxes=coords; left=right=player=opponent=preview=""; wantPreview=false;
        last=SystemClock.elapsedRealtime(); serial=0;
    }
    static synchronized void requestPreview(){
        boxes=null; left=right=player=opponent=preview=""; wantPreview=true; serial=0;
        last=SystemClock.elapsedRealtime();
    }
    static synchronized JSObject snapshot(){
        JSObject r=new JSObject();
        r.put("active",active);r.put("error",error);r.put("seq",serial);
        r.put("age",SystemClock.elapsedRealtime()-last);
        r.put("left",left);r.put("right",right);r.put("player",player);r.put("opponent",opponent);
        if(!preview.isEmpty()){r.put("preview",preview);preview="";}
        return r;
    }
    private static synchronized void publish(float[] config,String p,String o,String l,String r){
        if(active&&config==boxes){left=l;right=r;player=p;opponent=o;serial++;last=SystemClock.elapsedRealtime();}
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
    private boolean busy;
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
            Notification n=new Notification.Builder(this,"battle").setSmallIcon(getApplicationInfo().icon)
                .setContentTitle("PokeHelper · 2D").setContentText("Captura activa / Screen capture active")
                .setOngoing(true).addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null,"Detener / Stop",stop).build()).build();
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
        if(closed)return;
        try(Image image=input.acquireLatestImage()){
            float[] config=boxes;
            if(!active||image==null||busy||(!wantPreview&&(config==null||SystemClock.elapsedRealtime()<next)))return;
            Image.Plane plane=image.getPlanes()[0];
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
            next=SystemClock.elapsedRealtime()+700;
            busy=true;
            int mask=(int)config[16];
            String l=(mask&4)!=0?sample(config,8):"";
            String r=(mask&8)!=0?sample(config,12):"";
            Bitmap p=(mask&1)!=0?crop(config,0):null,o=(mask&2)!=0?crop(config,4):null;
            scan(p,first->scan(o,second->{publish(config,first,second,l,r);busy=false;}));
        }catch(RuntimeException ex){main.post(()->finish("frame"));}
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
            if(!task.isSuccessful()){main.post(()->finish("ocr"));return;}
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
            if(reader!=null)reader.close();
            if(recognizer!=null)recognizer.close();
            if(frame!=null)frame.recycle();
            thread.quitSafely();
        });
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
