const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const modal = $("#toolModal"), modalBody = $("#modalBody"), modalTitle = $("#modalTitle");
let activeTool = "";
let slideData = [{title:"Your presentation title", body:"Add your key message here."}];
let activeSlide = 0;

$("#year").textContent = new Date().getFullYear();
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2800)}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function downloadBytes(bytes,name,type="application/octet-stream"){downloadBlob(new Blob([bytes],{type}),name)}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function openModal(title,html){modalTitle.textContent=title;modalBody.innerHTML=html;modal.classList.add("open");modal.setAttribute("aria-hidden","false")}
function closeModal(){modal.classList.remove("open");modal.setAttribute("aria-hidden","true");modalBody.innerHTML=""}
$("#closeModal").onclick=closeModal;$("#cancelModal").onclick=closeModal;
modal.addEventListener("click",e=>{if(e.target===modal)closeModal()});
$("#menuToggle").onclick=()=>$("#mainNav").classList.toggle("open");
$$(".nav-link").forEach(a=>a.addEventListener("click",()=>$("#mainNav").classList.remove("open")));

function fileField(label,accept,multiple=false,id="files"){return `<div class="field"><label>${label}</label><input id="${id}" type="file" accept="${accept}" ${multiple?"multiple":""}><div class="file-list" id="${id}List"></div></div>`}
function action(label,fn){return `<button class="action-btn" id="doAction">${label}</button>`}
function selectedFiles(id="files"){return [...($("#"+id)?.files||[])]}
function pagesField(){return `<div class="field"><label>Page numbers</label><input id="pages" placeholder="Example: 1,3,5-7"><p class="help">Use page numbers separated by commas. Ranges such as 2-5 are supported.</p></div>`}
function parsePages(str,total){let out=[];for(const part of str.split(",").map(x=>x.trim()).filter(Boolean)){if(part.includes("-")){let [a,b]=part.split("-").map(Number);if(!Number.isInteger(a)||!Number.isInteger(b)||a<1||b<a)throw Error("Invalid page range.");for(let n=a;n<=Math.min(b,total);n++)out.push(n-1)}else{let n=Number(part);if(!Number.isInteger(n)||n<1||n>total)throw Error("Page number is outside the document.");out.push(n-1)}}return [...new Set(out)]}
async function readPdf(file){return PDFLib.PDFDocument.load(await file.arrayBuffer())}
async function savePdf(doc,name){downloadBytes(await doc.save(),name,"application/pdf");toast("Your PDF is ready to download.")}

function openPdfTool(tool){
 const titles={merge:"Merge PDF",split:"Split PDF",rotate:"Rotate PDF",delete:"Delete PDF pages",extract:"Extract PDF pages",compress:"Compress PDF",number:"Add page numbers",watermark:"Add watermark",pdfimages:"PDF to JPG / PNG",protect:"Protect PDF",pdfedit:"PDF Editor"};
 const title=titles[tool]||"PDF tool";
 if(tool==="protect"){openModal(title,`<p class="help">Password encryption is not included in this browser-only version yet. This tool is listed so it can be added in a later update. The other PDF actions below are available now.</p>`);return}
 let multi=tool==="merge";
 let html=fileField(multi?"Choose two or more PDF files":"Choose a PDF file",".pdf",multi);
 if(["split","extract","delete"].includes(tool))html+=pagesField();
 if(tool==="rotate")html+=`<div class="field"><label>Rotation</label><select id="rotation"><option value="90">90° clockwise</option><option value="180">180°</option><option value="270">270° clockwise</option></select></div>`;
 if(tool==="number")html+=`<div class="field"><label>Starting number</label><input id="startNumber" type="number" value="1" min="1"></div>`;
 if(tool==="watermark")html+=`<div class="field"><label>Watermark text</label><input id="watermarkText" value="CONFIDENTIAL"></div>`;
 if(tool==="pdfimages")html+=`<div class="field"><label>Image format</label><select id="imgFormat"><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></div><p class="help">Each PDF page is rendered as an image and downloaded separately.</p>`;
 if(tool==="compress")html+=`<p class="help">This browser-side optimization rewrites the PDF. It may not significantly reduce every PDF; already-compressed images may remain the same size.</p>`;
 if(tool==="pdfedit")html+=`<div class="field"><label>Text to add to every page</label><input id="overlayText" placeholder="Type annotation text"></div><div class="field"><label>Annotation position</label><select id="overlayPosition"><option value="top">Top of page</option><option value="bottom">Bottom of page</option></select></div><p class="help">This adds a new text overlay. It does not change existing PDF text in place.</p>`;
 html+=action(tool==="merge"?"Merge PDFs":tool==="pdfimages"?"Convert pages to images":"Process PDF");
 openModal(title,html);
 $("#files").addEventListener("change",()=>{$("#filesList").textContent=selectedFiles().map(f=>f.name).join(" · ")});
 $("#doAction").onclick=async()=>{
  try{
   const files=selectedFiles();if(!files.length)throw Error("Please choose a PDF file.");
   if(multi&&files.length<2)throw Error("Choose at least two PDF files.");
   if(tool==="merge"){const out=await PDFLib.PDFDocument.create();for(const f of files){const src=await readPdf(f);const copied=await out.copyPages(src,src.getPageIndices());copied.forEach(p=>out.addPage(p))}return savePdf(out,"merged.pdf")}
   const doc=await readPdf(files[0]);const total=doc.getPageCount();
   if(tool==="split"||tool==="extract"){const indices=parsePages($("#pages").value,total);if(!indices.length)throw Error("Enter the pages to extract.");const out=await PDFLib.PDFDocument.create();(await out.copyPages(doc,indices)).forEach(p=>out.addPage(p));return savePdf(out,"extracted-pages.pdf")}
   if(tool==="delete"){const indices=parsePages($("#pages").value,total);if(indices.length>=total)throw Error("You cannot delete every page.");indices.sort((a,b)=>b-a).forEach(i=>doc.removePage(i));return savePdf(doc,"pages-removed.pdf")}
   if(tool==="rotate"){const deg=Number($("#rotation").value);doc.getPages().forEach(p=>p.setRotation(PDFLib.degrees((p.getRotation().angle+deg)%360)));return savePdf(doc,"rotated.pdf")}
   if(tool==="number"||tool==="watermark"||tool==="pdfedit"){
    const font=await doc.embedFont(PDFLib.StandardFonts.Helvetica);doc.getPages().forEach((p,i)=>{const {width,height}=p.getSize();let text=tool==="number"?String(Number($("#startNumber").value||1)+i):tool==="watermark"?$("#watermarkText").value:$("#overlayText").value;if(!text)return;let size=tool==="watermark"?30:12;let x=tool==="watermark"?(width-font.widthOfTextAtSize(text,size))/2:40;let y=tool==="watermark"?height/2:$("#overlayPosition")?.value==="bottom"?25:height-35;p.drawText(text,{x,y,size,font,color:tool==="watermark"?PDFLib.rgb(.7,.7,.7):PDFLib.rgb(.12,.25,.48),opacity:tool==="watermark"?.28:1,rotate:tool==="watermark"?PDFLib.degrees(35):PDFLib.degrees(0)})});return savePdf(doc,tool==="number"?"numbered.pdf":tool==="watermark"?"watermarked.pdf":"annotated.pdf")
   }
   if(tool==="compress")return savePdf(doc,"optimized.pdf");
   if(tool==="pdfimages"){const data=await files[0].arrayBuffer();const pdf=await pdfjsLib.getDocument({data}).promise;const format=$("#imgFormat").value;for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),viewport=page.getViewport({scale:1.7}),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");canvas.width=viewport.width;canvas.height=viewport.height;await page.render({canvasContext:ctx,viewport}).promise;const blob=await new Promise(r=>canvas.toBlob(r,format,.92));downloadBlob(blob,`page-${n}.${format==="image/png"?"png":"jpg"}`)}toast("Page images created.");return}
  }catch(e){toast(e.message||"Something went wrong.")}
 };
}

function openImageTool(tool){
 const titles={imgpdf:"Images to PDF",jpgpng:"JPG to PNG",pngjpg:"PNG to JPG",imgcompress:"Image compressor",imgresize:"Image resizer"};
 let html=fileField("Choose image file(s)", "image/*",tool==="imgpdf");
 if(tool==="imgcompress")html+=`<div class="field"><label>Image quality: <b id="qualityVal">75%</b></label><input id="quality" type="range" min="10" max="100" value="75"></div>`;
 if(tool==="imgresize")html+=`<div class="field-row"><div class="field"><label>Width (px)</label><input id="imgWidth" type="number" min="1" placeholder="Width"></div><div class="field"><label>Height (px)</label><input id="imgHeight" type="number" min="1" placeholder="Height"></div></div><p class="help">Leave one dimension empty to keep the original aspect ratio.</p>`;
 html+=action(tool==="imgpdf"?"Create PDF":"Process image");
 openModal(titles[tool],html);
 $("#files").addEventListener("change",()=>{$("#filesList").textContent=selectedFiles().map(f=>f.name).join(" · ")});
 if($("#quality"))$("#quality").oninput=e=>$("#qualityVal").textContent=e.target.value+"%";
 $("#doAction").onclick=async()=>{try{
  const files=selectedFiles();if(!files.length)throw Error("Choose an image first.");
  if(tool==="imgpdf"){const pdf=await PDFLib.PDFDocument.create();for(const f of files){const img=await loadImage(f);const canvas=document.createElement("canvas");canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;canvas.getContext("2d").drawImage(img,0,0);const blob=await new Promise(r=>canvas.toBlob(r,"image/jpeg",.92));const bytes=await blob.arrayBuffer();const embedded=await pdf.embedJpg(bytes);const page=pdf.addPage([embedded.width,embedded.height]);page.drawImage(embedded,{x:0,y:0,width:embedded.width,height:embedded.height})}return savePdf(pdf,"images.pdf")}
  for(const f of files){const img=await loadImage(f),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");let w=img.naturalWidth,h=img.naturalHeight;if(tool==="imgresize"){const nw=Number($("#imgWidth").value),nh=Number($("#imgHeight").value);if(nw&&nh){w=nw;h=nh}else if(nw){h=Math.round(h*nw/w);w=nw}else if(nh){w=Math.round(w*nh/h);h=nh}else throw Error("Enter a new width or height.")}canvas.width=w;canvas.height=h;ctx.drawImage(img,0,0,w,h);let type=tool==="jpgpng"?"image/png":tool==="pngjpg"||tool==="imgcompress"||tool==="imgresize"?"image/jpeg":f.type;let quality=tool==="imgcompress"?Number($("#quality").value)/100:.9;const blob=await new Promise(r=>canvas.toBlob(r,type,quality));const ext=type==="image/png"?"png":"jpg";downloadBlob(blob,`${f.name.replace(/\.[^.]+$/,"")}-${tool}.${ext}`)}toast("Image file(s) created.")
 }catch(e){toast(e.message||"Image processing failed.")}}
}
function loadImage(file){return new Promise((resolve,reject)=>{const img=new Image(),url=URL.createObjectURL(file);img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=reject;img.src=url})}

function openConverter(tool){
 const names={textpdf:"Text to PDF",textdocx:"Text to DOCX",wordpdf:"Word to PDF",pdfword:"PDF to Word",exceltopdf:"Excel to PDF",pdfexcel:"PDF to Excel",ppttopdf:"PowerPoint to PDF",pdftoppt:"PDF to PowerPoint",doctxt:"DOCX to TXT"};
 let html="";
 if(tool==="textpdf"||tool==="textdocx")html=`<div class="field"><label>Your text</label><textarea id="plainText" placeholder="Type or paste your text here..."></textarea></div><div class="field"><label>File name</label><input id="outName" value="my-document"></div>${action("Create file")}`;
 else html=fileField("Choose your file",tool==="pdfword"||tool==="pdfexcel"||tool==="pdftoppt"?"application/pdf":tool==="exceltopdf"?".xlsx,.xls":".docx,.doc");
 if(tool==="pdfexcel"||tool==="exceltopdf")html+=`<div class="field"><label>Sheet (for Excel to PDF) / output</label><p class="help">The first worksheet is used. PDF-to-Excel uses a simple text-line extraction and may not preserve complex table layouts.</p></div>`;
 if(tool==="ppttopdf")html+=`<p class="help">High-fidelity PPTX rendering requires a presentation rendering engine. This browser-only version cannot accurately convert arbitrary PowerPoint files yet.</p>`;
 if(tool==="wordpdf")html+=`<p class="help">This basic converter extracts DOCX text and creates a clean PDF. Original page layout, images and complex formatting may not be preserved.</p>`;
 if(tool==="pdfword")html+=`<p class="help">Extracts readable PDF text into a new DOCX. Original formatting and page layout may not be preserved.</p>`;
 if(tool==="pdftoppt")html+=`<p class="help">Each PDF page becomes a full-slide image. Slides are not editable text objects.</p>`;
 if(tool==="doctxt")html+=`<p class="help">Extracts text from a DOCX file.</p>`;
 openModal(names[tool],html);
 if($("#files"))$("#files").addEventListener("change",()=>{$("#filesList").textContent=selectedFiles().map(f=>f.name).join(" · ")});
 $("#doAction").onclick=async()=>{try{
  if(tool==="textpdf"){const text=$("#plainText").value;if(!text.trim())throw Error("Enter some text.");const {jsPDF}=window.jspdf;const pdf=new jsPDF();const lines=pdf.splitTextToSize(text,170);let y=18;for(const line of lines){if(y>280){pdf.addPage();y=18}pdf.text(line,20,y);y+=7}pdf.save((($("#outName").value||"document").trim())+".pdf");toast("PDF created.");return}
  if(tool==="textdocx"){const text=$("#plainText").value;if(!text.trim())throw Error("Enter some text.");const {Document,Packer,Paragraph}=docx;const doc=new Document({sections:[{children:text.split(/\n/).map(t=>new Paragraph(t))}]});downloadBlob(await Packer.toBlob(doc),((($("#outName").value||"document").trim())+".docx"));toast("DOCX created.");return}
  const f=selectedFiles()[0];if(!f)throw Error("Choose a file first.");
  if(tool==="doctxt"){const result=await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()});downloadBlob(new Blob([result.value],{type:"text/plain"}),f.name.replace(/\.docx?$/i,"")+".txt");toast("Text extracted.");return}
  if(tool==="wordpdf"){const result=await mammoth.extractRawText({arrayBuffer:await f.arrayBuffer()});const {jsPDF}=window.jspdf;const pdf=new jsPDF();let y=18;for(const line of pdf.splitTextToSize(result.value,170)){if(y>280){pdf.addPage();y=18}pdf.text(line,20,y);y+=7}pdf.save("word-converted.pdf");toast("Basic PDF created.");return}
  if(tool==="pdfword"){const data=await f.arrayBuffer(),pdf=await pdfjsLib.getDocument({data}).promise;let text="";for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),content=await page.getTextContent();text+=content.items.map(x=>x.str).join(" ")+"\n\n"}const {Document,Packer,Paragraph}=docx;const doc=new Document({sections:[{children:text.split("\n").map(t=>new Paragraph(t))}]});downloadBlob(await Packer.toBlob(doc),"pdf-text.docx");toast("Text exported to DOCX.");return}
  if(tool==="exceltopdf"){const wb=XLSX.read(await f.arrayBuffer());const ws=wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(ws,{header:1});const {jsPDF}=window.jspdf;const pdf=new jsPDF({orientation:"landscape"});let y=15;rows.forEach(row=>{const line=row.map(v=>String(v??"")).join(" | ");const wrapped=pdf.splitTextToSize(line,270);wrapped.forEach(l=>{if(y>195){pdf.addPage();y=15}pdf.text(l,10,y);y+=7})});pdf.save("spreadsheet.pdf");toast("Spreadsheet exported.");return}
  if(tool==="pdfexcel"){const data=await f.arrayBuffer(),pdf=await pdfjsLib.getDocument({data}).promise;let rows=[];for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),content=await page.getTextContent();rows.push([`Page ${n}`]);content.items.forEach(x=>rows.push([x.str]))}const ws=XLSX.utils.aoa_to_sheet(rows),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Extracted text");XLSX.writeFile(wb,"pdf-extracted.xlsx");toast("Excel file created.");return}
  if(tool==="pdftoppt"){const data=await f.arrayBuffer(),pdf=await pdfjsLib.getDocument({data}).promise,pptx=new pptxgen();pptx.layout="LAYOUT_WIDE";for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),viewport=page.getViewport({scale:1.5}),canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");canvas.width=viewport.width;canvas.height=viewport.height;await page.render({canvasContext:ctx,viewport}).promise;const slide=pptx.addSlide();slide.addImage({data:canvas.toDataURL("image/png"),x:0,y:0,w:13.333,h:7.5})}await pptx.writeFile({fileName:"pdf-slides.pptx"});toast("PowerPoint created as page images.");return}
  if(tool==="ppttopdf")throw Error("PowerPoint to PDF needs a full presentation renderer. It is not supported in this browser-only build yet.");
 }catch(e){toast(e.message||"Conversion failed.")}}
}

function openWordEditor(){openModal("Word Editor",`<div class="editor-toolbar"><button data-cmd="bold"><b>B</b></button><button data-cmd="italic"><i>I</i></button><button data-cmd="underline"><u>U</u></button><button data-cmd="insertUnorderedList">• List</button><button data-cmd="justifyLeft">Left</button><button data-cmd="justifyCenter">Center</button><button data-cmd="justifyRight">Right</button><button data-cmd="formatBlock" data-value="H1">Heading</button><button data-cmd="formatBlock" data-value="P">Paragraph</button></div><div class="rich-editor" id="wordArea" contenteditable="true"><h1>My document</h1><p>Start writing your document here...</p></div><p class="help">This editor creates a new DOCX from your content. It does not preserve every feature from imported Word files.</p><div style="margin-top:15px">${action("Download as DOCX")}</div>`);
 $$(".editor-toolbar button").forEach(b=>b.onclick=()=>{document.execCommand(b.dataset.cmd,false,b.dataset.value||null);$("#wordArea").focus()});
 $("#doAction").onclick=async()=>{const html=$("#wordArea").innerHTML;const plain=$("#wordArea").innerText;const paragraphs=plain.split("\n").map(t=>new docx.Paragraph(t));const doc=new docx.Document({sections:[{children:paragraphs}]});downloadBlob(await docx.Packer.toBlob(doc),"edited-document.docx");toast("Word document downloaded.")};
}

function openExcelEditor(){openModal("Excel Editor",`<div class="field-row"><div class="field"><label>Rows</label><input id="sheetRows" type="number" min="2" max="30" value="8"></div><div class="field"><label>Columns</label><input id="sheetCols" type="number" min="2" max="15" value="6"></div></div><div class="editor-toolbar"><button id="makeGrid">Create grid</button><button id="loadSheet">Open XLSX</button><input id="sheetFile" type="file" accept=".xlsx,.xls" hidden></div><div class="sheet-wrap"><table class="sheet-grid" id="sheetGrid"></table></div><p class="help">Click any cell to edit it. This is a lightweight spreadsheet editor; advanced Excel formulas, charts and formatting are not fully supported.</p><div style="margin-top:15px">${action("Download as XLSX")}</div>`);
 function buildGrid(data){const table=$("#sheetGrid");table.innerHTML="";const maxCols=Math.max(2,...data.map(r=>r.length));const head=document.createElement("tr");head.innerHTML="<th></th>"+Array.from({length:maxCols},(_,i)=>`<th>${String.fromCharCode(65+i)}</th>`).join("");table.append(head);data.forEach((row,ri)=>{const tr=document.createElement("tr");tr.innerHTML=`<th>${ri+1}</th>`;for(let ci=0;ci<maxCols;ci++){const td=document.createElement("td");td.contentEditable="true";td.textContent=row[ci]??"";tr.append(td)}table.append(tr)})}
 buildGrid(Array.from({length:8},()=>Array(6).fill("")));
 $("#makeGrid").onclick=()=>{let r=Math.max(2,Math.min(30,Number($("#sheetRows").value)||8)),c=Math.max(2,Math.min(15,Number($("#sheetCols").value)||6));buildGrid(Array.from({length:r},()=>Array(c).fill("")))};
 $("#loadSheet").onclick=()=>$("#sheetFile").click();
 $("#sheetFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;const wb=XLSX.read(await f.arrayBuffer()),data=XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]],{header:1});buildGrid(data);toast("Spreadsheet loaded.")};
 $("#doAction").onclick=()=>{const data=$$("#sheetGrid tr").slice(1).map(tr=>$$("td",tr).map(td=>td.textContent));const ws=XLSX.utils.aoa_to_sheet(data),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,"Sheet1");XLSX.writeFile(wb,"edited-spreadsheet.xlsx");toast("Excel file downloaded.")};
}

function openPptEditor(){slideData=[{title:"Your presentation title",body:"Add your key message here."}];activeSlide=0;renderPptEditor()}
function renderPptEditor(){openModal("PowerPoint Editor",`<div class="editor-toolbar"><button id="addSlide">＋ Add slide</button><button id="removeSlide">− Remove slide</button><button id="pptDownload" class="action-btn">Download PPTX</button></div><div class="slide-workspace"><div class="slide-list" id="slideList"></div><div class="slide-canvas"><input id="slideTitle" value=""><textarea id="slideBody"></textarea></div></div><p class="help">Create a simple presentation with editable title and body text. Importing and fully editing existing PPTX files is not included yet.</p>`);
 const list=$("#slideList");slideData.forEach((s,i)=>{const b=document.createElement("button");b.className="slide-thumb"+(i===activeSlide?" active":"");b.textContent=`Slide ${i+1}: ${s.title||"Untitled"}`;b.onclick=()=>{saveCurrent();activeSlide=i;renderPptEditor()};list.append(b)});
 $("#slideTitle").value=slideData[activeSlide].title;$("#slideBody").value=slideData[activeSlide].body;
 $("#slideTitle").oninput=saveCurrent;$("#slideBody").oninput=saveCurrent;
 $("#addSlide").onclick=()=>{saveCurrent();slideData.push({title:"New slide",body:"Add text here."});activeSlide=slideData.length-1;renderPptEditor()};
 $("#removeSlide").onclick=()=>{if(slideData.length===1){toast("Keep at least one slide.");return}slideData.splice(activeSlide,1);activeSlide=Math.max(0,activeSlide-1);renderPptEditor()};
 $("#pptDownload").onclick=async()=>{saveCurrent();const pptx=new pptxgen();pptx.layout="LAYOUT_WIDE";slideData.forEach(s=>{const slide=pptx.addSlide();slide.background={color:"F8FAFF"};slide.addText(s.title,{x:.8,y:1.5,w:11.7,h:1.1,fontFace:"Aptos Display",fontSize:30,bold:true,color:"172033",align:"center"});slide.addText(s.body,{x:1.2,y:3,w:10.9,h:2.4,fontFace:"Aptos",fontSize:18,color:"3C4A60",align:"center",valign:"mid"})});await pptx.writeFile({fileName:"my-presentation.pptx"});toast("PowerPoint downloaded.")};
 function saveCurrent(){if($("#slideTitle")){slideData[activeSlide]={title:$("#slideTitle").value,body:$("#slideBody").value}}}
}

function openTool(tool){
 activeTool=tool;
 if(["merge","split","rotate","delete","extract","compress","number","watermark","pdfimages","protect","pdfedit"].includes(tool))return openPdfTool(tool);
 if(["imgpdf","jpgpng","pngjpg","imgcompress","imgresize"].includes(tool))return openImageTool(tool);
 if(["textpdf","textdocx","wordpdf","pdfword","exceltopdf","pdfexcel","ppttopdf","pdftoppt","doctxt"].includes(tool))return openConverter(tool);
 if(tool==="wordedit")return openWordEditor();
 if(tool==="excel-edit")return openExcelEditor();
 if(tool==="pptedit")return openPptEditor();
}
$$(".tool-card").forEach(card=>card.addEventListener("click",()=>openTool(card.dataset.tool)));

let filter="all";
function applyFilters(){const q=$("#toolSearch").value.trim().toLowerCase();let shown=0;$$(".tool-card").forEach(card=>{const matchFilter=filter==="all"||card.dataset.category===filter;const matchText=card.innerText.toLowerCase().includes(q);const show=matchFilter&&matchText;card.style.display=show?"flex":"none";if(show)shown++});$$(".tool-section").forEach(section=>{const any=$$(".tool-card",section).some(c=>c.style.display!=="none");section.style.display=any?"block":"none"});$("#noResults").style.display=shown?"none":"block"}
$("#toolSearch").addEventListener("input",applyFilters);
$$(".pill").forEach(p=>p.addEventListener("click",()=>{$$(".pill").forEach(x=>x.classList.remove("active"));p.classList.add("active");filter=p.dataset.filter;applyFilters()}));
