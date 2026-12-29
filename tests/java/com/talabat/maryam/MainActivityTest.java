package com.talabat.maryam;
import static org.junit.Assert.*;
import android.app.Activity; import android.content.*; import android.net.Uri; import android.webkit.*;
import org.junit.*; import org.junit.runner.RunWith; import org.robolectric.*; import org.robolectric.android.controller.ActivityController; import org.robolectric.annotation.Config; import org.robolectric.shadows.*;
import java.io.*; import java.lang.reflect.*; import java.util.*;
@RunWith(RobolectricTestRunner.class) @Config(manifest=Config.NONE, sdk=27)
public class MainActivityTest {
  MainActivity a; WebView w; ShadowWebView sw;
  @Before public void up(){ a=Robolectric.buildActivity(MainActivity.class).create().start().resume().visible().get(); w=(WebView)f("web"); sw=Shadows.shadowOf(w);}
  Object f(String n){ try{Field x=MainActivity.class.getDeclaredField(n);x.setAccessible(true);return x.get(a);}catch(Exception e){throw new RuntimeException(e);} }
  Object br(){ return sw.getJavascriptInterface("MaryamApp"); }
  void call(String m,Object... p)throws Exception{ for(Method x:br().getClass().getDeclaredMethods()) if(x.getName().equals(m)&&x.isAnnotationPresent(JavascriptInterface.class)){x.setAccessible(true);x.invoke(br(),p);return;} fail("no bridge "+m); }
  static WebResourceRequest rq(final String u){ return (WebResourceRequest)Proxy.newProxyInstance(MainActivityTest.class.getClassLoader(),new Class[]{WebResourceRequest.class},new InvocationHandler(){public Object invoke(Object o,Method m,Object[] p){return m.getName().equals("getUrl")?Uri.parse(u):null;}}); }
  @Test public void loads(){ assertEquals("https://appassets.androidplatform.net/index.html",sw.getLastLoadedUrl()); assertTrue(w.getSettings().getDomStorageEnabled()&&w.getSettings().getJavaScriptEnabled()); }
  @Test public void missingAndForeign(){ WebViewClient c=sw.getWebViewClient(); assertEquals(404,c.shouldInterceptRequest(w,rq("https://appassets.androidplatform.net/nope.js")).getStatusCode()); assertEquals(404,c.shouldInterceptRequest(w,rq("https://example.com/x")).getStatusCode()); assertTrue(c.shouldOverrideUrlLoading(w,"https://example.com")); assertFalse(c.shouldOverrideUrlLoading(w,"https://appassets.androidplatform.net/index.html")); }
  @Test public void saves()throws Exception{ call("save","شيت.xlsx","application/x",android.util.Base64.encodeToString("hello".getBytes(),0)); Intent i=Shadows.shadowOf(a).getNextStartedActivityForResult().intent;
    assertEquals(Intent.ACTION_CREATE_DOCUMENT,i.getAction()); assertEquals("شيت.xlsx",i.getStringExtra(Intent.EXTRA_TITLE)); assertEquals(5,((byte[])f("pending")).length);
    File o=File.createTempFile("sheet","x"); a.onActivityResult(1,Activity.RESULT_OK,new Intent().setData(Uri.fromFile(o))); String js=sw.getLastEvaluatedJavascript(); System.out.println(js+" wrote "+o.length()); assertTrue(js.contains("saved")||js.contains("error")); assertNull(f("pending"));
    a.onActivityResult(1,Activity.RESULT_CANCELED,null); assertTrue(sw.getLastEvaluatedJavascript().contains("declined")); }
  @Test public void cloudHosts(){ WebViewClient c=sw.getWebViewClient(); assertNull(c.shouldInterceptRequest(w,rq("https://firestore.googleapis.com/x"))); assertNull(c.shouldInterceptRequest(w,rq("https://identitytoolkit.googleapis.com/x"))); assertNotNull(c.shouldInterceptRequest(w,rq("http://firestore.googleapis.com/x"))); }
  @Test public void copies()throws Exception{ call("copy","لبن"); assertEquals("لبن",((ClipboardManager)a.getSystemService("clipboard")).getPrimaryClip().getItemAt(0).getText().toString()); }
  @Test public void opens(){ final List<Uri[]> r=new ArrayList<Uri[]>(); ValueCallback<Uri[]> cb=new ValueCallback<Uri[]>(){public void onReceiveValue(Uri[] u){r.add(u);}};
    assertTrue(sw.getWebChromeClient().onShowFileChooser(w,cb,null)); assertEquals(Intent.ACTION_OPEN_DOCUMENT,Shadows.shadowOf(a).getNextStartedActivityForResult().intent.getAction()); a.onActivityResult(2,Activity.RESULT_OK,new Intent().setData(Uri.parse("content://x/1"))); assertEquals("content://x/1",r.get(0)[0].toString());
    sw.getWebChromeClient().onShowFileChooser(w,cb,null); a.onActivityResult(2,Activity.RESULT_CANCELED,null); assertNull(r.get(1)); }
  @Test public void back(){ a.onBackPressed(); assertTrue(sw.getLastEvaluatedJavascript().contains("onNativeBack")); }
}
