package com.irgat.asistan;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GuncellePlugin.class);
        registerPlugin(DosyaPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
