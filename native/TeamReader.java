package io.github.lealk0.pokehelper.demo;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PluginCall;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

// Six name strips from the same frozen preview. No screenshot is written to disk.
final class TeamReader {
    private final TextRecognizer reader=TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
    private final JSArray names=new JSArray();
    private final PluginCall call;
    private final JSArray crops;
    TeamReader(PluginCall call,JSArray crops){this.call=call;this.crops=crops;}
    void read(int slot){
        if(slot==6){
            reader.close();
            JSObject result=new JSObject();result.put("names",names);
            call.resolve(result);return;
        }
        try{
            String data=crops.getString(slot);
            if(data.length()>300000)throw new IllegalArgumentException();
            byte[] bytes=Base64.decode(data,Base64.DEFAULT);
            Bitmap strip=BitmapFactory.decodeByteArray(bytes,0,bytes.length);
            if(strip==null)throw new IllegalArgumentException();
            reader.process(InputImage.fromBitmap(strip,0)).addOnCompleteListener(task->{
                strip.recycle();
                String line=task.isSuccessful()?task.getResult().getText().split("\\n")[0].trim():"";
                names.put(line);read(slot+1);
            });
        }catch(Exception e){reader.close();call.reject("team");}
    }
}
