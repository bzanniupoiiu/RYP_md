using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;
class PeachApp:Microsoft.VisualBasic.ApplicationServices.WindowsFormsApplicationBase {
 public PeachApp(){IsSingleInstance=true;}
 protected override void OnCreateMainForm(){MainForm=new Peach(CommandLineArgs.Count>0?CommandLineArgs[0]:"");}
 protected override void OnStartupNextInstance(Microsoft.VisualBasic.ApplicationServices.StartupNextInstanceEventArgs e){
  e.BringToForeground=true;
  if(e.CommandLine.Count>0)((Peach)MainForm).OpenNext(e.CommandLine[0]);
 }
}
class Peach:Form {
 class Note {public string path="", original=""; public DateTime stamp; public Encoding enc=new UTF8Encoding(false,true);}
 Dictionary<string,Note> notes=new Dictionary<string,Note>();
 Queue<string> waiting=new Queue<string>();
 public void OpenNext(string path){
  if(!ready){waiting.Enqueue(path);return;}
  if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;
  try{LoadNote(path);}catch(Exception ex){Error(ex);}
 }
 WebView2 view=new WebView2();
 string root=AppDomain.CurrentDomain.BaseDirectory, initial, recentFile;
 List<string> recent=new List<string>();
 JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=int.MaxValue};
 bool ready, closing;

 [STAThread] static void Main(string[] args){Application.EnableVisualStyles();if(args.Length>0)args[0]=Path.GetFullPath(args[0]);new PeachApp().Run(args);}
 public Peach(string arg){
 initial=arg; Text="桃笺  ·  RYP Markdown";AutoScaleMode=AutoScaleMode.None;
 var area=Screen.PrimaryScreen.WorkingArea;
 using(var g=System.Drawing.Graphics.FromHwnd(IntPtr.Zero)){
 float ratio=g.DpiX/96f;
 Width=Math.Min((int)(1180*ratio),area.Width-36);
 Height=Math.Min((int)(830*ratio),area.Height-36);
 MinimumSize=new System.Drawing.Size(Math.Min(Width,(int)(760*ratio)),Math.Min(Height,(int)(540*ratio)));
 }
 StartPosition=FormStartPosition.CenterScreen;
 Icon=System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
 view.Dock=DockStyle.Fill;Controls.Add(view);
 Shown+=async delegate{
 try{
 var profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"RYP_Peach");
 Directory.CreateDirectory(profile);recentFile=Path.Combine(profile,"recent.txt");
 if(File.Exists(recentFile))recent=File.ReadAllLines(recentFile).Take(15).ToList();
 view.CreationProperties=new CoreWebView2CreationProperties{UserDataFolder=profile};
 await view.EnsureCoreWebView2Async(null);
 var core=view.CoreWebView2;
 core.SetVirtualHostNameToFolderMapping("peach.invalid",root+"ui",CoreWebView2HostResourceAccessKind.Deny);
 core.NavigationStarting+=(s,e)=>{e.Cancel=!e.Uri.StartsWith("https://peach.invalid/index.html");};
 core.NewWindowRequested+=(s,e)=>{e.Handled=true;};
 core.WebMessageReceived+=(s,e)=>{try{if(e.Source=="https://peach.invalid/index.html")HandleCommand(json.Deserialize<Dictionary<string,string>>(e.WebMessageAsJson));}catch(Exception ex){Error(ex);}};
 core.Navigate("https://peach.invalid/index.html");
 }catch(Exception ex){Error(ex);}
 };
 FormClosing+=(s,e)=>{if(!closing&&ready){e.Cancel=true;view.CoreWebView2.PostWebMessageAsString("exit");}};
 }
 void Error(Exception ex){MessageBox.Show(this,ex.Message,"桃笺");}
 void Post(object data){view.CoreWebView2.PostWebMessageAsJson(json.Serialize(data));}
 void Report(string id,string type,string value){
 var file=notes[id].path;
 if(file!=""){recent.Remove(file);recent.Insert(0,file);recent=recent.Take(15).ToList();try{File.WriteAllLines(recentFile,recent);}catch(Exception ex){Error(ex);}}
 Post(new{type,id,value,path=file,name=file==""?"未命名":Path.GetFileName(file),recent=recent.ToArray()});
 }
 void LoadNote(string path,string content="",string kind="load"){
 var note=new Note();
 if(path!=""){
 path=Path.GetFullPath(path);
 foreach(var pair in notes)if(pair.Value.path.Equals(path,StringComparison.OrdinalIgnoreCase)){Post(new{type="select",id=pair.Key});return;}
 if(!new[]{".md",".markdown",".txt",".mdown"}.Contains(Path.GetExtension(path).ToLowerInvariant()))throw new Exception("请选择 Markdown 或文本文件");
 note.stamp=File.GetLastWriteTimeUtc(path);
 using(var r=new StreamReader(path,note.enc,true)){content=r.ReadToEnd();note.enc=r.CurrentEncoding;}
 }
 note.path=path;note.original=content;
 var id=Guid.NewGuid().ToString("N");notes[id]=note;Report(id,kind,content);
 }
 void SaveNote(string id,string text,bool copy,bool auto){
 var note=notes[id];var file=note.path;var stamp=note.stamp;var original=note.original;var enc=note.enc;
 if(auto&&(file==""||File.GetLastWriteTimeUtc(file)!=stamp)){Post(new{type="conflict",id});return;}
 string target=copy?"":file;
 if(target!=""&&File.GetLastWriteTimeUtc(target)!=stamp){MessageBox.Show(this,"文件已在外部更改，请另存为新文件。");target="";}
 if(target==""){using(var d=new SaveFileDialog{Filter="Markdown|*.md|文本|*.txt",FileName=file==""?"未命名.md":Path.GetFileName(file)}){if(d.ShowDialog(this)!=DialogResult.OK){Post(new{type="cancel",id});return;}target=d.FileName;}}
 if(notes.Any(x=>x.Key!=id&&x.Value.path.Equals(target,StringComparison.OrdinalIgnoreCase)))throw new Exception("目标已在另一标签打开");
 if(original.Contains("\r\n"))text=text.Replace("\r\n","\n").Replace("\n","\r\n");
 var temp=target+"."+Guid.NewGuid().ToString("N")+".tmp";
 try{File.WriteAllText(temp,text,enc);if(File.Exists(target))File.Replace(temp,target,null);else File.Move(temp,target);}
 finally{if(File.Exists(temp))File.Delete(temp);}
 note.path=target;note.original=text;note.stamp=File.GetLastWriteTimeUtc(target);Report(id,"saved","");
 }
 HashSet<string> folders=new HashSet<string>(), entries=new HashSet<string>();
 void Browse(string dir){
 if(!folders.Contains(dir))return;
 var kids=Directory.EnumerateDirectories(dir).Where(x=>(File.GetAttributes(x)&(FileAttributes.ReparsePoint|FileAttributes.Hidden))==0&&!new[]{"node_modules","venv","__pycache__"}.Contains(Path.GetFileName(x))).OrderBy(x=>x).ToArray();
 var files=Directory.EnumerateFiles(dir).Where(x=>new[]{".md",".markdown",".mdown"}.Contains(Path.GetExtension(x).ToLowerInvariant())).OrderBy(x=>x).ToArray();
 folders.UnionWith(kids);entries.UnionWith(files);Post(new{type="tree",dir,kids,files});
 }
 async void Export(string id,string text,string format){
 try{
 using(var d=new SaveFileDialog{Filter=format+"|*."+format,FileName=Path.GetFileNameWithoutExtension(notes[id].path)+"."+format}){
 if(d.ShowDialog(this)!=DialogResult.OK)return;
 if(format=="pdf"){
 if(!await view.CoreWebView2.PrintToPdfAsync(d.FileName))throw new Exception("PDF 导出失败");
 }else{
 var temp=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString("N")+".md");
 try{
 File.WriteAllText(temp,text,new UTF8Encoding(false));
 var info=new System.Diagnostics.ProcessStartInfo(root+@"export-tools\pypandoc\files\pandoc.exe","--sandbox -f markdown-raw_html-raw_tex --standalone -t "+format+" -o \""+d.FileName+"\" \""+temp+"\"");
 info.CreateNoWindow=true;info.UseShellExecute=false;info.RedirectStandardError=true;
 using(var proc=System.Diagnostics.Process.Start(info)){
 var errors=await proc.StandardError.ReadToEndAsync();proc.WaitForExit();
 if(proc.ExitCode!=0)throw new Exception(errors);
 if(errors.Contains("Could not fetch"))MessageBox.Show(this,"部分图片未嵌入，请检查导出文件。");
 }
 }finally{File.Delete(temp);}
 }
 Post(new{type="notice",value="已导出 "+Path.GetFileName(d.FileName)});
 }
 }catch(Exception ex){Error(ex);}
 }
 string library;
 async void SearchNotes(string query){
 try{
 if(String.IsNullOrEmpty(library)){Post(new{type="matches",value="请先打开笔记文件夹"});return;}
 var start=library;
 var matches=await System.Threading.Tasks.Task.Run(()=>{
 var dirs=new Stack<string>();dirs.Push(start);
 var hits=new List<KeyValuePair<int,string>>();
 var terms=query.Split(new[]{' ','，',',','、'},StringSplitOptions.RemoveEmptyEntries);
 int count=0;
 while(dirs.Count>0&&count<1500){
 var dir=dirs.Pop();
 try{
 foreach(var child in Directory.GetDirectories(dir))if((File.GetAttributes(child)&(FileAttributes.ReparsePoint|FileAttributes.Hidden))==0&&!new[]{"node_modules","venv","__pycache__"}.Contains(Path.GetFileName(child)))dirs.Push(child);
 foreach(var path in Directory.GetFiles(dir,"*.md")){
 if(++count>1500)break;
 var info=new FileInfo(path);
 if(info.Length>2000000||(info.Attributes&FileAttributes.ReparsePoint)!=0)continue;
 foreach(var line in File.ReadLines(path)){
 var score=terms.Count(t=>line.IndexOf(t,StringComparison.OrdinalIgnoreCase)>=0);
 if(score==0)continue;
 hits.Add(new KeyValuePair<int,string>(score,path.Substring(start.Length)+"\n"+line.Substring(0,Math.Min(line.Length,400))));
 if(hits.Count>24)hits=hits.OrderByDescending(x=>x.Key).Take(6).ToList();
 }
 }
 }catch(UnauthorizedAccessException){}catch(IOException){}
 }
 return String.Join("\n\n",hits.OrderByDescending(x=>x.Key).Take(6).Select(x=>x.Value));
 });
 Post(new{type="matches",value=matches.Length==0?"暂无匹配，请缩短关键词":matches});
 }catch(Exception ex){Error(ex);}
 }
 async void Ask(Dictionary<string,string> m){
 try{
 Uri uri;
 if(!Uri.TryCreate(m["url"],UriKind.Absolute,out uri)||!(uri.Scheme=="https"||(uri.Scheme=="http"&&uri.IsLoopback))||uri.UserInfo!="")throw new Exception("请使用 HTTPS 或本机服务地址");
 if(MessageBox.Show(this,"将发送侧栏中的指令、材料和 API 密钥至 "+uri.GetLeftPart(UriPartial.Authority)+"，继续吗？","桃笺 AI",MessageBoxButtons.OKCancel)!=DialogResult.OK){Post(new{type="reply",value="已取消"});return;}
 using(var client=new System.Net.Http.HttpClient(new System.Net.Http.HttpClientHandler{AllowAutoRedirect=false})){
 client.Timeout=TimeSpan.FromSeconds(100);
 if(m["key"]!="")client.DefaultRequestHeaders.Authorization=new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer",m["key"]);
 var body=json.Serialize(new{model=m["model"],messages=new[]{new{role="user",content=m["text"]}}});
 using(var result=await client.PostAsync(uri,new System.Net.Http.StringContent(body,Encoding.UTF8,"application/json"))){
 if(!result.IsSuccessStatusCode)throw new Exception("服务返回 HTTP "+(int)result.StatusCode+"，请检查地址、模型及密钥");
 var data=json.Deserialize<Completion>(await result.Content.ReadAsStringAsync());
 Post(new{type="reply",value=data.choices[0].message.content});
 }
 }
 }catch(Exception ex){Post(new{type="reply",value="请求失败 · "+ex.Message});}
 }
 public class Completion{public Choice[] choices{get;set;}}
 public class Choice{public ResponseText message{get;set;}}
 public class ResponseText{public string content{get;set;}}
 void HandleCommand(Dictionary<string,string> m){
 var cmd=m["cmd"];string id=m["id"],text=m["text"];
 if(cmd=="ready"){ready=true;if(initial!="")OpenNext(initial);while(waiting.Count>0)OpenNext(waiting.Dequeue());if(notes.Count==0)LoadNote("","","welcome");return;}
 if(cmd=="ask"){Ask(m);return;}
 if(cmd=="lookup"){SearchNotes(text);return;}
 if(cmd=="docx"||cmd=="html"||cmd=="pdf"){Export(id,text,cmd);return;}
 if(cmd=="folder"){using(var picker=new FolderBrowserDialog())if(picker.ShowDialog(this)==DialogResult.OK){library=picker.SelectedPath;folders.Clear();entries.Clear();folders.Add(picker.SelectedPath);Post(new{type="root",dir=picker.SelectedPath});Browse(picker.SelectedPath);}return;}
 if(cmd=="browse"){Browse(text);return;}
 if(cmd=="entry"&&entries.Contains(text)){OpenNext(text);return;}
 if(cmd=="image"){
 var path=notes[id].path;if(path=="")throw new Exception("请先保存文档，再粘贴图片");
 var assets=Path.GetFileNameWithoutExtension(path)+".assets";
 var dir=Path.Combine(Path.GetDirectoryName(path),assets);
 Directory.CreateDirectory(dir);
 var img=Guid.NewGuid().ToString("N")+".png";
 File.WriteAllBytes(Path.Combine(dir,img),Convert.FromBase64String(text));
 Post(new{type="image",id,value=Uri.EscapeDataString(assets)+"/"+img});return;}
 if(cmd=="preview"){
 var path=notes[id].path;if(path=="")return;
 var rel=Uri.UnescapeDataString(text);
 if(Path.IsPathRooted(rel)||rel.Contains(":"))return;
 var dir=Path.GetDirectoryName(path);
 var target=Path.GetFullPath(Path.Combine(dir,rel));
 var ext=Path.GetExtension(target).ToLowerInvariant();
 if(!target.StartsWith(dir+Path.DirectorySeparatorChar,StringComparison.OrdinalIgnoreCase)||!new[]{".png",".jpg",".jpeg",".gif",".webp"}.Contains(ext)||!File.Exists(target)||new FileInfo(target).Length>12000000)return;
 Post(new{type="picture",id,src=text,value="data:image/"+(ext==".jpg"?"jpeg":ext.Substring(1))+";base64,"+Convert.ToBase64String(File.ReadAllBytes(target))});return;}
 if(cmd=="restore"){LoadNote("",text,"restore");return;}
 if(cmd=="open"){using(var d=new OpenFileDialog{Multiselect=true,Filter="Markdown 和文本|*.md;*.markdown;*.mdown;*.txt"})if(d.ShowDialog(this)==DialogResult.OK)foreach(var f in d.FileNames)OpenNext(f);return;}
 if(cmd=="recent"&&recent.Contains(text))OpenNext(text);
 if(cmd=="new")LoadNote("");
 if(cmd=="drop")notes.Remove(id);
 if(cmd=="exit"){closing=true;Close();}
 if(cmd=="print")view.CoreWebView2.ShowPrintUI();
 if(cmd=="save"||cmd=="as"||cmd=="auto")try{SaveNote(id,text,cmd=="as",cmd=="auto");}catch{Post(new{type="cancel",id});throw;}
 }
}
