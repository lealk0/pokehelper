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
                .putExtra("language",(int)call.getInt("language",0)).putExtra("token",result.getData()));
            call.resolve();
        } catch (RuntimeException ex) {
            CaptureService.end("start"); call.reject("start");
        }
    }

    @PluginMethod public void readTeam(PluginCall call){
        JSArray crops=call.getArray("crops");
        if(crops==null||crops.length()!=6){call.reject("team");return;}
        new TeamReader(call,crops).read(0);
    }
    @PluginMethod public void status(PluginCall call) {
        call.resolve(CaptureService.snapshot(call.getInt("pSeq",0),call.getInt("oSeq",0)));
    }
    @PluginMethod public void configure(PluginCall call) {
        try {
            JSArray coords=call.getArray("coords");
            if (coords==null||coords.length()!=16) throw new IllegalArgumentException();
            float[] boxes=new float[17];
            for (int i=0;i<16;i++) {
                boxes[i]=(float)coords.getDouble(i);
                if(!(boxes[i]>=0&&boxes[i]<=1))throw new IllegalArgumentException();
            }
            for(int i=0;i<16;i+=4)if(boxes[i+2]-boxes[i]<.02||boxes[i+3]-boxes[i+1]<.01)
                throw new IllegalArgumentException();
            String mode=call.getString("method","names");
            // Bits 0,1 select OCR, bits 2,3 select sprite crops.
            boxes[16]=mode.equals("ai")?28:mode.equals("sprites")?12:mode.equals("hybrid")?15:mode.equals("nuzlocke")?6:3;
            // Bit 5 enables paired, scene-aware sampling for automatic AI only.
            if(mode.equals("ai") && call.getBoolean("battleOnly",true))boxes[16]=60;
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
