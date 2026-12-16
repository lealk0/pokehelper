package io.github.lealk0.pokehelper.demo;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle state) {
        registerPlugin(BattleCapture.class);
        super.onCreate(state);
    }
}
