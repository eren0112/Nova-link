package app.novalink.chat;
import android.app.Activity;
import android.webkit.*;
import android.os.Bundle;
import android.net.Uri;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.media.AudioManager;
public class MainActivity extends Activity {
 WebView view;
 PermissionRequest pending;
 final String host="novalink-realtime-relay.onrender.com";
 boolean safe(Uri u){return "https".equals(u.getScheme())&&host.equals(u.getHost())&&(u.getPort()==-1||u.getPort()==443);}
 public void onCreate(Bundle saved){
  super.onCreate(saved);
  view=new WebView(this);setContentView(view);view.setBackgroundColor(0xff111320);
  WebSettings s=view.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);
  try{WebSettings.class.getMethod("setMediaPlaybackRequiresUserGesture",boolean.class).invoke(s,false);}catch(Exception ignored){}
  view.setWebViewClient(new WebViewClient(){public boolean shouldOverrideUrlLoading(WebView w,String url){return !safe(Uri.parse(url));}});
  view.setWebChromeClient(new WebChromeClient(){
   public void onPermissionRequest(PermissionRequest r){
    if(!safe(r.getOrigin())||pending!=null){r.deny();return;}
    java.util.List<String> ask=new java.util.ArrayList<>();
    for(String x:r.getResources()){
     String p=x.equals("android.webkit.resource.AUDIO_CAPTURE")?"android.permission.RECORD_AUDIO":x.equals("android.webkit.resource.VIDEO_CAPTURE")?"android.permission.CAMERA":null;
     if(p==null){r.deny();return;}if(checkCallingOrSelfPermission(p)!=0)ask.add(p);
    }
    if(ask.isEmpty()){r.grant(r.getResources());return;}
    pending=r;
    try{Activity.class.getMethod("requestPermissions",String[].class,int.class).invoke(MainActivity.this,ask.toArray(new String[0]),42);}catch(Exception e){pending=null;r.deny();}
   }
   public void onPermissionRequestCanceled(PermissionRequest r){if(pending==r)pending=null;}
  });
  view.loadUrl("https://"+host+"/");
 }
 public void onRequestPermissionsResult(int code,String[] names,int[] results){
  PermissionRequest r=pending;pending=null;if(r==null)return;
  boolean ok=results.length>0;for(int v:results)if(v!=0)ok=false;
  if(ok)r.grant(r.getResources());else r.deny();
 }
 public void onBackPressed(){view.loadUrl("javascript:if(window.goBack)goBack()");}
 protected void onDestroy(){view.destroy();super.onDestroy();}
}
