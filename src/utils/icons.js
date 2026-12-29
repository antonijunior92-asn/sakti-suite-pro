import {
  FileText,
  Calculator,
  ShieldCheck,
  Download,
  Sparkles,
  Settings,
  Sun,
  Moon,
  PanelRight,
  X,
  Star,
  Copy,
  Zap,
  RotateCcw,
  Upload,
  FileUp,
  Image as ImageIcon,
  ScanSearch,
  Layers,
  Trash2,
  CheckCheck,
  FileSpreadsheet,
  FileCode2,
  FileDown,
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
  Clock,
  Play,
  Square,
  History,
  Minimize2,
  CaseUpper,
  ClipboardPaste,
  Table,
  KeyRound,
  Building2,
  ChevronRight,
  ShieldAlert,
  Loader2,
} from 'lucide';

const ICONS = {
  FileText,
  Calculator,
  ShieldCheck,
  Download,
  Sparkles,
  Settings,
  Sun,
  Moon,
  PanelRight,
  X,
  Star,
  Copy,
  Zap,
  RotateCcw,
  Upload,
  FileUp,
  Image: ImageIcon,
  ScanSearch,
  Layers,
  Trash2,
  CheckCheck,
  FileSpreadsheet,
  FileCode2,
  FileDown,
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
  Clock,
  Play,
  Square,
  History,
  Minimize2,
  CaseUpper,
  ClipboardPaste,
  Table,
  KeyRound,
  Building2,
  ChevronRight,
  ShieldAlert,
  Loader2,
};

function attrsToString(attrs = {}) {
  return Object.entries(attrs)
    .map(([k, v]) => `${k}="${String(v).replace(/"/g, '&quot;')}"`)
    .join(' ');
}

export function renderIcon(name, { size = 15, strokeWidth = 1.9, className = '' } = {}) {
  const def = ICONS[name];
  if (!def) return '';
  const children = def
    .map(([tag, attrs]) => `<${tag} ${attrsToString(attrs)} />`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" class="${className}" aria-hidden="true">${children}</svg>`;
}
