import React, { useState, useEffect } from 'react';
import { X, Download, FileCode2, Copy, Check, Code2 } from 'lucide-react';

interface SourceFileEntry {
  path: string;
  label: string;
  content: string;
}

interface CodeExportModalProps {
  open: boolean;
  onClose: () => void;
}

export async function triggerBlobDownload(
  url: string,
  filename: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(url, { credentials: 'include' });
    if (!res.ok) {
      return { ok: false, error: `ดาวน์โหลดไม่สำเร็จ (รหัส ${res.status})` };
    }
    const contentType = res.headers.get('content-type') || '';
    if (filename.endsWith('.zip') && contentType.includes('text/html')) {
      return {
        ok: false,
        error: 'ไม่สามารถโหลดไฟล์ ZIP ได้ในขณะนี้ กรุณาใช้ปุ่มคัดลอกโค้ดแทน',
      };
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    return { ok: true };
  } catch {
    return { ok: false, error: 'เกิดข้อผิดพลาดในการดาวน์โหลดไฟล์' };
  }
}

export const CodeExportModal: React.FC<CodeExportModalProps> = ({ open, onClose }) => {
  const [files, setFiles] = useState<SourceFileEntry[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloadStatus, setDownloadStatus] = useState<string>('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    setDownloadStatus('');
    fetch('/api/export/source-files')
      .then((r) => r.json())
      .then((data: { files?: SourceFileEntry[] }) => {
        const list = data.files ?? [];
        setFiles(list);
        if (list.length > 0 && !list.some((f) => f.path === selectedPath)) {
          setSelectedPath(list[0].path);
        }
      })
      .catch(() => {
        setDownloadStatus('ไม่สามารถโหลดรายการไฟล์โค้ดได้');
      })
      .finally(() => setLoading(false));
  }, [open, selectedPath]);

  if (!open) return null;

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];

  const handleCopyCode = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setDownloadStatus('เบราว์เซอร์ไม่อนุญาตให้คัดลอกอัตโนมัติ กรุณากดคลิกในกล่องโค้ดแล้ว Ctrl+A / Ctrl+C');
    }
  };

  const handleDownload = async (url: string, filename: string, key: string) => {
    setDownloadingKey(key);
    setDownloadStatus('');
    const result = await triggerBlobDownload(url, filename);
    setDownloadingKey(null);
    if (!result.ok) {
      setDownloadStatus(result.error || 'ดาวน์โหลดไม่สำเร็จ');
    } else {
      setDownloadStatus(`ดาวน์โหลด ${filename} เรียบร้อยแล้ว`);
    }
  };

  const handleDownloadCurrentTextFile = () => {
    if (!activeFile) return;
    const cleanName = activeFile.path.startsWith('index.html')
      ? 'index.html'
      : activeFile.path.split('/').pop() || 'code.txt';
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = cleanName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
    setDownloadStatus(`บันทึกไฟล์ ${cleanName} เรียบร้อยแล้ว`);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ดาวน์โหลดและดูไฟล์โค้ดโปรเจกต์"
    >
      <div className="bg-white border border-neutral-200 rounded-2xl w-full max-w-5xl h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Code2 className="w-5 h-5 text-orange-600" />
            <div>
              <h2 className="text-base font-bold text-[#111215]">
                ไฟล์โค้ดเว็บไซต์ CROWNLINE (ดาวน์โหลด &amp; คัดลอกโค้ด)
              </h2>
              <p className="text-xs text-neutral-500">
                เลือกดาวน์โหลดไฟล์ หรือเปิดคัดลอกโค้ดแต่ละไฟล์ได้โดยตรงจากหน้านี้
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-2 text-neutral-500 hover:text-[#111215] rounded-lg hover:bg-neutral-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-6 py-3 bg-[#FAFAFA] border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void handleDownload('/api/export/github-index', 'index.html', 'html')
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 disabled:bg-neutral-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {downloadingKey === 'html'
                  ? 'กำลังสร้างไฟล์...'
                  : 'โหลด index.html (ไฟล์เดียวไม่เป็น ZIP)'}
              </span>
            </button>

            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void handleDownload(
                  '/assets/aistudio/image_140aeed0.png',
                  'CROWNLINE-Poster.png',
                  'poster'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#111215] bg-white border border-neutral-300 hover:bg-neutral-100 disabled:bg-neutral-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 text-orange-600" />
              <span>
                {downloadingKey === 'poster'
                  ? 'กำลังโหลดรูป...'
                  : 'โหลดรูปโปสเตอร์ (.png)'}
              </span>
            </button>

            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void handleDownload(
                  '/api/export/github-zip',
                  'CROWNLINE-GitHub-Pages.zip',
                  'github-zip'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-neutral-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>
                {downloadingKey === 'github-zip'
                  ? 'กำลังสร้าง ZIP...'
                  : 'โหลด .zip สำหรับใส่ GitHub'}
              </span>
            </button>

            <button
              type="button"
              disabled={downloadingKey !== null}
              onClick={() =>
                void handleDownload(
                  '/api/export/project-zip',
                  'CROWNLINE-Fullstack-Project.zip',
                  'zip'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#111215] hover:bg-neutral-800 disabled:bg-neutral-400 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>
                {downloadingKey === 'zip'
                  ? 'กำลังบีบอัด ZIP...'
                  : 'โหลดซอร์สโค้ด (.zip)'}
              </span>
            </button>
          </div>

          {downloadStatus && (
            <span className="text-xs font-medium text-emerald-700">{downloadStatus}</span>
          )}
        </div>

        {/* GitHub Pages Checklist */}
        <div className="px-6 py-2.5 bg-indigo-50 border-b border-indigo-100 text-[12px] text-indigo-950 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="font-semibold text-indigo-700">วิธีใส่ GitHub ให้เปิดเว็บได้แน่นอน:</span>
          <span>1) แตกไฟล์ <span className="font-mono-num font-semibold">CROWNLINE-GitHub-Pages.zip</span> ก่อน</span>
          <span>2) ลากเฉพาะ <strong>5 ไฟล์ข้างใน</strong> ไว้หน้าแรกของ Repo (ให้เห็น <span className="font-mono-num font-semibold">index.html</span> ชั้นนอกสุด)</span>
          <span>3) ไปที่ <span className="font-semibold">Settings → Pages → Branch: main / (root) → Save</span></span>
        </div>

        {/* Split Sidebar + Code Editor View */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* File list */}
          <div className="md:col-span-4 border-b md:border-b-0 md:border-r border-neutral-200 bg-[#F7F7F5] p-3 overflow-y-auto space-y-1">
            <p className="px-2.5 py-1 text-[11px] font-semibold text-neutral-500">
              เลือกดูโค้ดรายไฟล์ ({files.length} ไฟล์)
            </p>
            {loading ? (
              <p className="px-2.5 py-3 text-xs text-neutral-500">กำลังโหลดไฟล์โค้ด...</p>
            ) : (
              files.map((file) => {
                const active = file.path === activeFile?.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111215] text-white font-semibold'
                        : 'text-neutral-700 hover:bg-neutral-200/70'
                    }`}
                  >
                    <div className="truncate">{file.label}</div>
                    <div
                      className={`text-[11px] font-mono-num truncate ${
                        active ? 'text-neutral-300' : 'text-neutral-500'
                      }`}
                    >
                      {file.path}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Code Viewer */}
          <div className="md:col-span-8 flex flex-col min-h-0 bg-[#111215] text-neutral-100">
            <div className="px-4 py-2.5 border-b border-neutral-800 flex items-center justify-between gap-3">
              <span className="text-xs font-mono-num text-neutral-300 truncate">
                {activeFile?.path || ''}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadCurrentTextFile}
                  disabled={!activeFile}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-md cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>บันทึกไฟล์นี้</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopyCode()}
                  disabled={!activeFile}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold bg-orange-600 hover:bg-orange-500 text-white rounded-md cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>คัดลอกโค้ดแล้ว</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>คัดลอกโค้ดทั้งหมด</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <textarea
              readOnly
              value={activeFile?.content || ''}
              onFocus={(e) => e.target.select()}
              className="flex-1 w-full p-4 bg-[#111215] text-neutral-200 font-mono-num text-xs leading-relaxed resize-none focus:outline-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
