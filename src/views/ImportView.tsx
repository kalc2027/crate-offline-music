import { useEffect, useMemo, useRef, useState } from 'react'
import { Link2, FileUp, FileMusic, Loader2, Trash2, ArrowRight, Check, Sparkles, UploadCloud } from 'lucide-react'
import type { AccentKey, ParsedTrack, SourceType } from '../types/music'
import { useLibrary } from '../context/LibraryContext'
import { useToast } from '../context/ToastContext'
import { fetchLinkMetadata, parseTrackInput, parsedToTracks } from '../lib/parser'
import { ACCENT_LIST, accentHex } from '../data/accents'
import { go } from '../lib/router'
import type { LinkMetadata } from '../lib/parser'
import { titleCaseSlug } from '../lib/utils'

const DEMO_TRACKLIST = `Bohemian Rhapsody - Queen
Blinding Lights - The Weeknd
One More Time - Daft Punk
Sweet Dreams - Eurythmics
Midnight City - M83
Take On Me - a-ha
Lose Yourself to Dance - Daft Punk
Rhythm Is a Dancer - Snap!
Lady - Modjo
Feel So Close - Calvin Harris`

export function ImportView() {
  const { createPlaylist, enrichPlaylist, importAudioFilesIntoPlaylist, playlists } = useLibrary()
  const { pushToast } = useToast()

  const [tab, setTab] = useState<'playlist' | 'files'>('playlist')
  const [linkUrl, setLinkUrl] = useState('')
  const [linkInfo, setLinkInfo] = useState<LinkMetadata | null>(null)
  const [lookingUp, setLookingUp] = useState(false)
  const [playlistName, setPlaylistName] = useState('')
  const [accent, setAccent] = useState<AccentKey>('acid')
  const [rawText, setRawText] = useState('')
  const [swapOrder, setSwapOrder] = useState(false)
  const parsed = useMemo(() => parseTrackInput(rawText, swapOrder), [rawText, swapOrder])
  const [list, setList] = useState<ParsedTrack[]>([])
  const [enrichOnline, setEnrichOnline] = useState(true)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileTextRef = useRef<HTMLInputElement>(null)

  // Audio files tab state
  const [audioFiles, setAudioFiles] = useState<File[]>([])
  const [targetPlaylistId, setTargetPlaylistId] = useState<string>('')
  const [fileDragOver, setFileDragOver] = useState(false)
  const fileAudioRef = useRef<HTMLInputElement>(null)

  useEffect(() => { setList(parsed) }, [parsed])

  const handleLookup = async () => {
    if (!linkUrl.trim()) { pushToast('Paste a playlist link first.', 'info'); return }
    setLookingUp(true)
    try {
      const info = await fetchLinkMetadata(linkUrl)
      setLinkInfo(info)
      if (info.isTrack && info.trackTitle) {
        setRawText(prev => prev.trim() ? `${prev.trim()}\n${info.trackTitle}` : info.trackTitle!)
        pushToast('Single track detected — added to the tracklist below.', 'ok')
      } else {
        setPlaylistName(info.name)
        pushToast(`Loaded "${info.name}". Now paste its tracklist or upload an export file.`, 'ok')
      }
    } catch {
      pushToast('Could not read link details. Enter a playlist name manually below.', 'err')
    } finally {
      setLookingUp(false)
    }
  }

  const handleTextFile = async (file: File) => {
    try {
      const text = await file.text()
      setRawText(text)
      if (!playlistName.trim()) setPlaylistName(titleCaseSlug(file.name))
      const count = parseTrackInput(text, swapOrder).length
      pushToast(`Loaded ${file.name} — found ${count} tracks.`, 'ok')
    } catch {
      pushToast('Could not read that file.', 'err')
    }
  }

  const handleImport = async () => {
    const name = playlistName.trim() || (linkInfo?.name ?? 'Imported Playlist')
    setBusy(true)
    try {
      const tracks = parsedToTracks(list, linkInfo?.source ?? 'text')
      const created = await createPlaylist({
        name,
        source: (linkInfo?.source ?? (list.length ? 'text' : 'local')) as SourceType,
        sourceUrl: linkUrl.trim() || undefined,
        accent,
        coverUrl: linkInfo?.coverUrl,
        tracks,
      })
      if (list.length === 0) {
        pushToast(`Created "${name}". Use "Add tracks" or drop MP3s to fill it.`, 'ok')
        go(`#/playlist/${encodeURIComponent(created.id)}`)
        return
      }
      if (enrichOnline) {
        setProgress({ done: 0, total: tracks.length })
        await enrichPlaylist(created.id, (done, total) => setProgress({ done, total }))
      }
      pushToast(`Imported ${tracks.length} tracks into "${name}".`, 'ok')
      go(`#/playlist/${encodeURIComponent(created.id)}`)
    } catch (e) {
      pushToast(e instanceof Error ? e.message : 'Import failed', 'err')
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  const handleAudioImport = async () => {
    if (!audioFiles.length) { pushToast('Choose or drop audio files first.', 'info'); return }
    setBusy(true)
    try {
      const res = await importAudioFilesIntoPlaylist(targetPlaylistId || null, audioFiles, playlistName)
      pushToast(`Matched ${res.matched} tracks and added ${res.added} files. Saved offline now!`, 'ok')
      go(`#/playlist/${encodeURIComponent(res.playlist.id)}`)
    } catch {
      pushToast('Failed to store audio files. Check available browser storage.', 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="px-4 sm:px-8 py-6 sm:py-10 max-w-5xl mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <p className="font-mono-tech text-xs uppercase tracking-widest text-[#00ff66] mb-2">Send playlists from anywhere</p>
          <h1 className="font-display text-5xl sm:text-7xl uppercase leading-[0.95]">Import to Crate</h1>
        </div>
        <div className="inline-flex bg-[#1b1f1c] p-1 rounded-full border border-[#313833]">
          <button type="button" onClick={() => setTab('playlist')} className={`h-11 px-4 sm:px-5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer ${tab === 'playlist' ? 'bg-[#00ff66] text-[#0d130f]' : 'text-[#b8c2bb]'}`}>
            <Link2 className="w-4 h-4" /> Other apps
          </button>
          <button type="button" onClick={() => setTab('files')} className={`h-11 px-4 sm:px-5 rounded-full text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer ${tab === 'files' ? 'bg-[#00ff66] text-[#0d130f]' : 'text-[#b8c2bb]'}`}>
            <FileMusic className="w-4 h-4" /> My audio files
          </button>
        </div>
      </div>

      {tab === 'playlist' ? (
        <div className="space-y-6">
          {/* Step 1 */}
          <section className="bg-[#1a1d1b] border border-[#2e3530] rounded-md p-5 sm:p-6">
            <h2 className="font-display text-2xl uppercase mb-1">1. Paste a playlist link (optional)</h2>
            <p className="text-sm text-[#a4aea7] mb-4">Works with Spotify, Apple Music, YouTube Music and Deezer links. For Spotify we fetch the real playlist title and cover automatically.</p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="url"
                value={linkUrl}
                onChange={e => setLinkUrl(e.target.value)}
                placeholder="https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"
                aria-label="Playlist link from another music app"
                className="flex-1 h-12 px-4 bg-[#111311] border border-[#363d38] rounded text-base text-[#eef3ef] placeholder:text-[#737d76] focus:border-[#00ff66]"
              />
              <button type="button" onClick={handleLookup} disabled={lookingUp} className="h-12 px-6 bg-[#eef3ef] hover:bg-white text-[#141615] font-bold text-sm rounded inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60">
                {lookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />} Read link
              </button>
            </div>

            {linkInfo && (
              <div className="mt-4 p-3 bg-[#121512] border border-[#2f3631] rounded flex items-center gap-3">
                {linkInfo.coverUrl ? <img src={linkInfo.coverUrl} alt="" className="w-12 h-12 object-cover rounded" /> : <div className="w-12 h-12 bg-[#252b27] rounded flex items-center justify-center"><Check className="w-5 h-5 text-[#00ff66]" /></div>}
                <div className="min-w-0">
                  <p className="font-semibold text-sm truncate">{linkInfo.name}</p>
                  <p className="font-mono-tech text-[11px] uppercase text-[#00ff66]">{linkInfo.source} link connected</p>
                </div>
              </div>
            )}

            <p className="text-xs text-[#9aa49d] mt-4 leading-relaxed bg-[#151816] border border-[#2a302c] p-3 rounded">
              Browsers block other apps from exposing their full tracklists cross-site, so links give us the playlist name & cover. To get the songs in, do one of these: paste copied track names below, upload a CSV/JSON export (Exportify, Soundiiz, TuneMyMusic), or drag in your MP3s to auto-match.
            </p>
          </section>

          {/* Step 2 */}
          <section className="bg-[#1a1d1b] border border-[#2e3530] rounded-md p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h2 className="font-display text-2xl uppercase">2. Add the songs</h2>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => { setRawText(DEMO_TRACKLIST); setLinkInfo(prev => prev ?? { name: 'Classic Party Mix', source: 'text', url: '' }); if (!playlistName) setPlaylistName('Classic Party Mix') }} className="h-10 px-3 text-xs font-semibold border border-[#3c453f] hover:bg-[#262c28] rounded flex items-center gap-1.5 cursor-pointer">
                  <Sparkles className="w-3.5 h-3.5 text-[#00ff66]" /> Load sample songs
                </button>
                <button type="button" onClick={() => fileTextRef.current?.click()} className="h-10 px-3 text-xs font-semibold border border-[#3c453f] hover:bg-[#262c28] rounded flex items-center gap-1.5 cursor-pointer">
                  <FileUp className="w-3.5 h-3.5" /> Upload CSV / JSON / TXT
                </button>
                <input ref={fileTextRef} type="file" accept=".csv,.json,.txt,text/csv,application/json,text/plain" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) handleTextFile(f); e.target.value = '' }} />
              </div>
            </div>

            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true) }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => {
                e.preventDefault(); setDragOver(false)
                const f = e.dataTransfer.files?.[0]
                if (f) {
                  if (/\.(mp3|flac|m4a|wav|ogg|aac)$/i.test(f.name) || f.type.startsWith('audio/')) {
                    setTab('files'); setAudioFiles(prev => [...prev, f]); pushToast('Audio file moved to the "My audio files" tab.', 'info')
                  } else handleTextFile(f)
                }
              }}
              className={`rounded border transition-colors ${dragOver ? 'border-[#00ff66] bg-[#00ff66]/5' : 'border-transparent'}`}
            >
              <textarea
                value={rawText}
                onChange={e => setRawText(e.target.value)}
                rows={7}
                aria-label="Paste tracklist or CSV content"
                placeholder={'Song Title - Artist Name\nMidnight City - M83\nOr drop a CSV / JSON export file here…'}
                className="w-full p-4 bg-[#111311] border border-[#363d38] rounded font-mono-tech text-sm text-[#eef3ef] placeholder:text-[#6d7770] focus:border-[#00ff66] resize-y"
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-[#a4aea7]">
              <label className="inline-flex items-center gap-2 cursor-pointer min-h-[44px]">
                <input type="checkbox" checked={swapOrder} onChange={e => setSwapOrder(e.target.checked)} className="w-4 h-4 accent-[#00ff66]" />
                Lines are in <code className="font-mono-tech text-[#eef3ef]">Artist - Title</code> order (artist first)
              </label>
              <span className="font-mono-tech text-[#00ff66] uppercase">{list.length} tracks ready</span>
            </div>

            {list.length > 0 && (
              <div className="mt-4 max-h-72 overflow-y-auto border border-[#2c322e] rounded">
                {list.slice(0, 100).map((p, i) => (
                  <div key={`${p.title}-${i}`} className="flex items-center gap-3 px-3 py-2 border-b border-[#242a26] text-sm">
                    <span className="font-mono-tech text-xs text-[#7d8780] w-7">{i + 1}</span>
                    <span className="font-semibold truncate flex-1">{p.title}</span>
                    <span className="text-[#a4aea7] truncate w-28 sm:w-44 text-right">{p.artist}</span>
                    <button type="button" onClick={() => setList(prev => prev.filter((_, idx) => idx !== i))} aria-label={`Remove ${p.title}`} className="w-11 h-9 flex items-center justify-center text-[#8f9992] hover:text-[#ff6138] cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                {list.length > 100 && <p className="p-2 text-xs text-center text-[#a4aea7]">+ {list.length - 100} more tracks</p>}
              </div>
            )}
          </section>

          {/* Step 3 */}
          <section className="bg-[#1a1d1b] border border-[#2e3530] rounded-md p-5 sm:p-6">
            <h2 className="font-display text-2xl uppercase mb-4">3. Name & style your playlist</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="import-name" className="block font-mono-tech text-xs uppercase tracking-wider text-[#a4aea7] mb-2">Playlist name</label>
                <input id="import-name" type="text" value={playlistName} onChange={e => setPlaylistName(e.target.value)} placeholder="Late Night Drives" className="w-full h-12 px-4 bg-[#111311] border border-[#363d38] rounded text-base focus:border-[#00ff66]" />
              </div>
              <div>
                <span className="block font-mono-tech text-xs uppercase tracking-wider text-[#a4aea7] mb-2">Sleeve accent color</span>
                <div className="flex items-center gap-1">
                  {ACCENT_LIST.map(a => (
                    <button key={a.key} type="button" onClick={() => setAccent(a.key)} aria-label={a.label} aria-pressed={accent === a.key} className="w-11 h-11 flex items-center justify-center rounded-full cursor-pointer hover:bg-white/5">
                      <span className="w-6 h-6 rounded-full flex items-center justify-center" style={{ background: a.hex, boxShadow: accent === a.key ? `0 0 0 2px #141615, 0 0 0 4px ${a.hex}` : 'none' }}>
                        {accent === a.key && <Check className="w-3.5 h-3.5 text-[#111]" />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="mt-4 inline-flex items-center gap-2 text-sm text-[#c4cec7] cursor-pointer min-h-[44px]">
              <input type="checkbox" checked={enrichOnline} onChange={e => setEnrichOnline(e.target.checked)} className="w-4 h-4 accent-[#00ff66]" />
              Match album artwork & 30s previews online after importing (iTunes catalog)
            </label>

            {progress && (
              <div className="mt-4">
                <div className="flex justify-between font-mono-tech text-xs text-[#00ff66] mb-1"><span>Matching artwork & previews…</span><span>{progress.done}/{progress.total}</span></div>
                <div className="h-1.5 bg-[#2a302c] rounded overflow-hidden"><div className="h-full bg-[#00ff66] transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} /></div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={handleImport}
                disabled={busy}
                className="h-13 px-8 py-3.5 bg-[#00ff66] hover:bg-[#3dff86] text-[#0d130f] font-bold text-sm uppercase tracking-wider rounded-full inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                style={{ boxShadow: `0 0 0 1px ${accentHex(accent)}22` }}
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRight className="w-4 h-4" />}
                {list.length ? `Import ${list.length} tracks` : 'Create empty playlist'}
              </button>
              <p className="text-xs text-[#9aa49d]">Imported playlists open immediately. You can download previews offline inside the playlist.</p>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="bg-[#1a1d1b] border border-[#2e3530] rounded-md p-5 sm:p-6">
            <h2 className="font-display text-2xl uppercase mb-2">Bring your own music</h2>
            <p className="text-sm text-[#a4aea7] mb-5 max-w-3xl">Drop MP3, FLAC, M4A, WAV or OGG files you own. Crate reads embedded ID3 tags (title, artist, album art) and stores the full audio in your browser for offline, ad-free playback.</p>

            <div
              onDragOver={e => { e.preventDefault(); setFileDragOver(true) }}
              onDragLeave={() => setFileDragOver(false)}
              onDrop={e => {
                e.preventDefault(); setFileDragOver(false)
                const fs = Array.from(e.dataTransfer.files || []).filter(f => f.type.startsWith('audio/') || /\.(mp3|flac|m4a|wav|ogg|aac|opus)$/i.test(f.name))
                if (fs.length) setAudioFiles(prev => [...prev, ...fs])
                else pushToast('Please drop audio files (MP3, FLAC, M4A, WAV…).', 'err')
              }}
              className={`p-8 text-center border-2 border-dashed rounded-md cursor-pointer transition-colors ${fileDragOver ? 'border-[#00ff66] bg-[#00ff66]/5' : 'border-[#3a433d] hover:border-[#00ff66]/60'}`}
              onClick={() => fileAudioRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileAudioRef.current?.click() } }}
            >
              <UploadCloud className="w-10 h-10 mx-auto text-[#00ff66] mb-3" />
              <p className="font-display text-2xl uppercase">Drop audio files here</p>
              <p className="text-sm text-[#a4aea7] mt-1">or click to browse your device — multiple files supported</p>
              <input ref={fileAudioRef} type="file" multiple accept="audio/*,.mp3,.flac,.m4a,.wav,.ogg,.aac,.opus" className="hidden" onChange={e => { const fs = Array.from(e.target.files || []); if (fs.length) setAudioFiles(prev => [...prev, ...fs]); e.target.value = '' }} />
            </div>

            {audioFiles.length > 0 && (
              <div className="mt-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-tech text-xs uppercase text-[#00ff66]">{audioFiles.length} audio files selected</span>
                  <button type="button" onClick={() => setAudioFiles([])} className="text-xs text-[#a4aea7] hover:text-white underline cursor-pointer">Clear selection</button>
                </div>
                <div className="max-h-60 overflow-y-auto border border-[#2c322e] rounded divide-y divide-[#242a26]">
                  {audioFiles.map((f, i) => (
                    <div key={`${f.name}-${i}`} className="flex items-center justify-between px-3 py-2 text-sm gap-3">
                      <span className="truncate">{f.name}</span>
                      <span className="font-mono-tech text-xs text-[#8f9992] shrink-0">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label htmlFor="match-target" className="block font-mono-tech text-xs uppercase tracking-wider text-[#a4aea7] mb-2">Destination</label>
                <select id="match-target" value={targetPlaylistId} onChange={e => setTargetPlaylistId(e.target.value)} className="w-full h-12 px-3 bg-[#111311] border border-[#363d38] rounded text-sm focus:border-[#00ff66]">
                  <option value="">Create a brand-new playlist</option>
                  {playlists.map(p => <option key={p.id} value={p.id}>Match into: {p.name}</option>)}
                </select>
                <p className="text-xs text-[#9aa49d] mt-2">Choosing an existing playlist automatically matches files to tracks with the same title & artist!</p>
              </div>
              {!targetPlaylistId && (
                <div>
                  <label htmlFor="file-pl-name" className="block font-mono-tech text-xs uppercase tracking-wider text-[#a4aea7] mb-2">New playlist name (optional)</label>
                  <input id="file-pl-name" type="text" value={playlistName} onChange={e => setPlaylistName(e.target.value)} placeholder="My MP3 Collection" className="w-full h-12 px-4 bg-[#111311] border border-[#363d38] rounded text-base focus:border-[#00ff66]" />
                </div>
              )}
            </div>

            <button type="button" onClick={handleAudioImport} disabled={busy || !audioFiles.length} className="mt-6 h-13 px-8 py-3.5 bg-[#00ff66] hover:bg-[#3dff86] text-[#0d130f] font-bold text-sm uppercase tracking-wider rounded-full inline-flex items-center gap-2 cursor-pointer disabled:opacity-40">
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileMusic className="w-4 h-4" />} Store & play offline
            </button>
          </section>
        </div>
      )}
    </div>
  )
}
