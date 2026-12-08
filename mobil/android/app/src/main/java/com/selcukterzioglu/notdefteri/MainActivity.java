package com.selcukterzioglu.notdefteri;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(KasaPlugin.class);
        registerPlugin(EsitlePlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (savedInstanceState == null) KasaPlugin.gecicileriSil(this);
    }
}
