package io.github.lealk0.pokehelper.demo;

import android.app.Activity;
import android.content.Intent;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name="BattleCapture")
public class BattleCapture extends Plugin {
    @PluginMethod public void start(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 || CaptureService.active) {
            call.reject("unavailable"); return;
        }
        MediaProjectionManager manager=getContext().getSystemService(MediaProjectionManager.class);
        startActivityForResult(call, manager.createScreenCaptureIntent(), "consent");
    }

    @ActivityCallback private void consent(PluginCall call, ActivityResult result) {
        if (call==null) return;
        if (result.getResultCode()!=Activity.RESULT_OK || result.getData()==null) {
            call.reject("denied"); return;
        }
        try {
            CaptureService.begin();
            getContext().startForegroundService(new Intent(getContext(),CaptureService.class)
                .putExtra("token",result.getData()));
            call.resolve();
        } catch (RuntimeException ex) {
            CaptureService.end("start"); call.reject("start");
        }
    }

    @PluginMethod public void status(PluginCall call) {
        call.resolve(CaptureService.snapshot());
    }
    @PluginMethod public void configure(PluginCall call) {
        try {
            JSArray coords=call.getArray("coords");
            if (coords==null||coords.length()!=8) throw new IllegalArgumentException();
            float[] boxes=new float[8];
            for (int i=0;i<8;i++) {
                boxes[i]=(float)coords.getDouble(i);
                if(!(boxes[i]>=0&&boxes[i]<=1))throw new IllegalArgumentException();
            }
            for(int i=0;i<8;i+=4)if(boxes[i+2]-boxes[i]<.02||boxes[i+3]-boxes[i+1]<.01)
                throw new IllegalArgumentException();
            CaptureService.configure(boxes);
            call.resolve();
        } catch(Exception ex){call.reject("coords");}
    }
    @PluginMethod public void preview(PluginCall call) {
        CaptureService.requestPreview(); call.resolve();
    }
    private void halt(){
        if(CaptureService.active){
            CaptureService.end("");
            getContext().stopService(new Intent(getContext(),CaptureService.class));
        }
    }
    @PluginMethod public void stop(PluginCall call){halt();call.resolve();}
    @Override protected void handleOnStop(){halt();}
    @Override protected void handleOnDestroy(){halt();}
}
