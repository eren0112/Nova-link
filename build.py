from struct import pack
import zipfile,json,base64
p=lambda *a:pack('<'+'I'*len(a),*a)
h=lambda *a:pack('<'+'H'*len(a),*a)
def chunk(t,head,body=b''):return h(t,8+len(head))+p(8+len(head)+len(body))+head+body
def pool(items):
 d=b'';idx=b''
 for s in items:
  idx+=p(len(d));d+=h(len(s))+s.encode('utf-16le')+h(0)
 return chunk(1,p(len(items),0,0,28+len(idx),0),idx+d+b'\0'*(-len(d)%4))
attrs=dict(theme=0,label=1,icon=2,name=3,exported=16,configChanges=31,minSdkVersion=524,versionCode=539,versionName=540,windowSoftInputMode=555,targetSdkVersion=624,allowBackup=640)
strings=list(attrs)
def i(x):
 if x not in strings:strings.append(x)
 return strings.index(x)
N=0xffffffff;ns=i('http://schemas.android.com/apk/res/android')
def node(t,b):return chunk(t,p(1,N),b)
def tag(tagname,children=b'',**kw):
 a=b''
 for k,v in sorted(kw.items(),key=lambda kv:attrs.get(kv[0],9999)):
  typ,num=(3,i(v)) if isinstance(v,str) else v if isinstance(v,tuple) else (16,v)
  a+=p(ns if k in attrs else N,i(k),num if typ==3 else N,8+(typ<<24),num)
 return node(258,p(N,i(tagname))+h(20,20,len(kw),0,0,0)+a)+children+node(259,p(N,i(tagname)))
package='app.novalink.chat'
main=tag('intent-filter',tag('action',name='android.intent.action.MAIN')+tag('category',name='android.intent.category.LAUNCHER'))
activity=tag('activity',main,name=package+'.MainActivity',exported=(18,N),configChanges=0x5a0,windowSoftInputMode=16)
app=tag('application',activity,label='NovaLink',theme=(1,0x0103006c),icon=(1,0x7f010000),allowBackup=(18,0))
perms=b''.join(tag('uses-permission',name='android.permission.'+x) for x in ['INTERNET','CAMERA','RECORD_AUDIO','MODIFY_AUDIO_SETTINGS'])
root=tag('manifest',tag('uses-sdk',minSdkVersion=26,targetSdkVersion=34)+perms+app,package=package,versionCode=2,versionName='2.0')
n=p(i('android'),ns)
xml=chunk(3,b'',pool(strings)+chunk(384,b'',p(*[0x1010000+v for v in attrs.values()]))+node(256,n)+root+node(257,n))
types=pool(['drawable']);keys=pool(['icon'])
spec=chunk(514,p(1,1),p(0))
entry=chunk(513,p(1,1,72,52)+bytes(48),p(0,8,0,0x03000008,0))
pkg=chunk(512,p(127)+package.encode('utf-16le').ljust(256,b'\0')+p(288,1,288+len(types),1,0),types+keys+spec+entry)
arsc=chunk(2,p(1),pool(['res/drawable/icon.png'])+pkg)
with zipfile.ZipFile('unsigned.apk','w') as z:
 z.writestr('AndroidManifest.xml',xml,8)
 z.writestr('classes.dex',open('out/classes.dex','rb').read(),8)
 z.writestr('res/drawable/icon.png',zipfile.ZipFile('upload/NovaLink.apk').read('res/mipmap-hdpi-v4/ic_launcher.png'))
 f=zipfile.ZipInfo('resources.arsc');f.extra=h(0xffff,(-z.fp.tell()-30-len(f.filename))%4)+bytes((-z.fp.tell()-30-len(f.filename))%4)
 z.writestr(f,arsc)
