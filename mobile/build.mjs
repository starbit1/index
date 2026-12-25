import {build} from 'esbuild'
import {mkdirSync,copyFileSync,readFileSync,writeFileSync,existsSync,readdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
mkdirSync('www',{recursive:true})
for(const f of ['live.css','Icon.svg','Inter_400Regular.ttf','Inter_700Bold.ttf','star-192.png','star-512.png','OFL.txt','notices.txt'])copyFileSync('../dist/'+f,'www/'+f)
for(const f of ['safe.css','index.html','wallet.webmanifest'])copyFileSync(f,'www/'+f)
await build({absWorkingDir:process.cwd(),entryPoints:['app.mjs'],bundle:true,format:'esm',outfile:'www/app.js',minify:true,target:'es2022'})
if(!process.argv.includes('--native'))process.exit(0)
const cap=(...args)=>execFileSync('./node_modules/.bin/cap',args,{stdio:'inherit'})
for(const platform of ['android','ios'])if(!existsSync(platform))cap('add',platform)
function patch(file,key,value){
 const s=readFileSync(file,'utf8')
 if(s.includes(value))return
 if(!s.includes(key))throw Error(file)
 writeFileSync(file,s.replace(key,value))
}
const root='android/app/src/main/'
patch(root+'AndroidManifest.xml','android:allowBackup="true"','android:allowBackup="false" android:usesCleartextTraffic="false"')
patch(root+'java/family/starbit/wallet/MainActivity.java','extends BridgeActivity {}',`extends BridgeActivity {
 @Override public void onCreate(android.os.Bundle b){
   getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
   super.onCreate(b);
   com.getcapacitor.Bridge bridge = getBridge();
   android.webkit.WebView.setWebContentsDebuggingEnabled(false);
   if(android.os.Build.VERSION.SDK_INT>=26) bridge.getWebView().setImportantForAutofill(android.view.View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
 }
}`)
patch(root+'java/family/starbit/wallet/MainActivity.java','bridge.getWebView().setImportantForAutofill','if(android.os.Build.VERSION.SDK_INT>=26) bridge.getWebView().setImportantForAutofill')
patch('android/app/build.gradle','versionName "1.0"','versionName "1.0.0"')
patch('ios/App/App/Info.plist','<key>CAPACITOR_DEBUG</key>','<key>NSFaceIDUsageDescription</key><string>Authorize access to your wallet on this device.</string><key>NSCameraUsageDescription</key><string>Scan payment QR codes.</string><key>CAPACITOR_DEBUG</key>')
patch('ios/App/App/AppDelegate.swift','var window: UIWindow?',`var window: UIWindow?
    private var cover: UIView?`)
patch('ios/App/App/AppDelegate.swift','// Sent when the application is about to move',`let screen = UIView(frame: window?.bounds ?? .zero)
        screen.backgroundColor = .black
        window?.addSubview(screen)
        cover = screen
        // Sent when the application is about to move`)
patch('ios/App/App/AppDelegate.swift','func applicationDidBecomeActive(_ application: UIApplication) {','func applicationDidBecomeActive(_ application: UIApplication) {\n        cover?.removeFromSuperview()\n        cover = nil')
const icon=(size,out,scale=1)=>execFileSync('convert',['www/star-512.png','-resize',String(Math.round(size*scale)),'-background','#082f32','-gravity','center','-extent',size+'x'+size,'-alpha','remove','-alpha','off',out])
icon(1024,'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
for(const f of readdirSync('ios/App/App/Assets.xcassets/Splash.imageset'))if(f.endsWith('.png'))icon(1500,'ios/App/App/Assets.xcassets/Splash.imageset/'+f,.16)
for(const dir of readdirSync(root+'res')){
 const path=root+'res/'+dir+'/'
 if(existsSync(path+'splash.png'))icon(960,path+'splash.png',.17)
 if(existsSync(path+'ic_launcher.png')){
  for(const f of ['ic_launcher','ic_launcher_round','ic_launcher_foreground'])icon(432,path+f+'.png',f.endsWith('foreground')?.58:1)
 }
}
cap('sync')
