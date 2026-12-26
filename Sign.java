import java.io.*;import java.security.*;import java.util.*;import com.android.apksig.*;
class Sign{public static void main(String[] a)throws Exception{
KeyStore k=KeyStore.getInstance("PKCS12");char[] p=System.getenv("KEYPASS").toCharArray();k.load(new FileInputStream("key.p12"),p);
ApkSigner.SignerConfig c=new ApkSigner.SignerConfig.Builder("nova",(PrivateKey)k.getKey("nova",p),Collections.singletonList((java.security.cert.X509Certificate)k.getCertificate("nova"))).build();
File out=new File("/mnt/data/NovaLink.apk");
new ApkSigner.Builder(Collections.singletonList(c)).setInputApk(new File("unsigned.apk")).setOutputApk(out).setMinSdkVersion(26).setV1SigningEnabled(true).setV2SigningEnabled(true).build().sign();
ApkVerifier.Result r=new ApkVerifier.Builder(out).build().verify();System.out.println(r.isVerified()+" "+r.getErrors()+" "+r.isVerifiedUsingV2Scheme());}}
