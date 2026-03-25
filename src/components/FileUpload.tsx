import React, { useCallback, useState } from 'react';
import { UploadCloud, FileText } from 'lucide-react';
import { cn } from '../lib/utils';
import Papa from 'papaparse';

interface FileUploadProps {
  onUpload: (csvData: string, parsedData: any[]) => void;
}

export default function FileUpload({ onUpload }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = (file: File) => {
    setError(null);
    if (file.type !== 'text/csv' && !file.name.endsWith('.csv')) {
      setError('Please upload a valid CSV file.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      Papa.parse(text, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.errors.length > 0) {
            console.warn('CSV Parsing Errors:', results.errors);
          }
          onUpload(text, results.data);
        },
        error: (err: any) => {
          setError('Failed to parse CSV: ' + err.message);
        }
      });
    };
    reader.onerror = () => {
      setError('Failed to read file.');
    };
    reader.readAsText(file);
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, []);

  const onFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  }, []);

  return (
    <div className="w-full max-w-2xl mx-auto mt-12">
      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={cn(
          "border-2 border-dashed rounded-2xl p-12 text-center transition-colors cursor-pointer",
          isDragging ? "border-indigo-500 bg-indigo-50/50" : "border-slate-300 hover:border-slate-400 bg-white"
        )}
        onClick={() => document.getElementById('file-upload')?.click()}
      >
        <input
          id="file-upload"
          type="file"
          accept=".csv"
          className="hidden"
          onChange={onFileInput}
        />
        <div className="flex flex-col items-center justify-center space-y-4">
          <div className="p-4 bg-slate-100 rounded-full">
            <UploadCloud className="w-8 h-8 text-slate-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-slate-900">Upload Meta Ads Export</h3>
            <p className="text-sm text-slate-500 mt-1">Drag and drop your CSV file here, or click to browse</p>
          </div>
          <div className="flex items-center text-xs text-slate-400 mt-4">
            <FileText className="w-4 h-4 mr-1" />
            <span>CSV files only</span>
          </div>
        </div>
      </div>
      {error && (
        <div className="mt-4 p-4 bg-red-50 text-red-600 rounded-lg text-sm text-center">
          {error}
        </div>
      )}
    </div>
  );
}
