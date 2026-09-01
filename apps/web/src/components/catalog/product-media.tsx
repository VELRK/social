'use client';

import { useState } from 'react';
import { ImagePlus, Star, Trash2, Video } from 'lucide-react';
import { mediaClient, mediaUrl, type ProductDetail } from '@/lib/api/catalog';
import { FileUploader } from '@/components/ui/file-uploader';

type MediaItem = ProductDetail['media'][number];

function videoEmbed(url: string) {
  const yt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]+)/);
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`;
  const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

export function ProductMediaPanel({
  productId,
  media,
  onChanged,
  onError,
}: {
  productId?: string;
  media: MediaItem[];
  onChanged: () => Promise<void> | void;
  onError: (message: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [videoUrl, setVideoUrl] = useState('');
  const images = media.filter((item) => (item.kind ?? 'IMAGE') === 'IMAGE');
  const videos = media.filter((item) => item.kind === 'VIDEO');
  const main = images.find((item) => item.isPrimary) ?? images[0] ?? null;
  const gallery = images.filter((item) => item.id !== main?.id);

  async function run(task: () => Promise<unknown>) {
    setBusy(true);
    try {
      await task();
      await onChanged();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Media update failed');
    } finally {
      setBusy(false);
    }
  }

  if (!productId) {
    return (
      <div className="card card-body">
        <h3 style={{ marginTop: 0 }}>Media</h3>
        <p style={{ color: 'var(--text-muted)', marginBottom: 0 }}>
          Save the product first, then add a main photo, gallery, and video on this same page.
        </p>
      </div>
    );
  }

  return (
    <div className="card card-body">
      <div className="media-head">
        <div>
          <h3 style={{ margin: 0 }}>Media</h3>
          <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: 13 }}>
            Main image, gallery, and optional product video
          </p>
        </div>
        <FileUploader
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          busy={busy}
          label={main ? 'Add to gallery' : 'Upload main image'}
          onFiles={(files) =>
            void run(async () => {
              for (const [index, file] of files.entries()) {
                await mediaClient.upload('PRODUCT', productId, file, { isPrimary: !main && index === 0 });
              }
            })
          }
        />
      </div>

      <div className="media-stage">
        <div className="media-hero">
          {main ? (
            <img src={mediaUrl(main.url)} alt={main.alt ?? main.filename} />
          ) : (
            <label className="media-drop">
              <ImagePlus size={28} />
              <strong>Main image</strong>
              <span>JPG, PNG, or WebP · up to 8 MB</span>
              <input
                type="file"
                accept="image/*"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void run(() => mediaClient.upload('PRODUCT', productId, file, { isPrimary: true }));
                }}
              />
            </label>
          )}
          {main ? <span className="media-chip">Main image</span> : null}
        </div>
        <div className="media-gallery">
          {gallery.map((item) => (
            <div className="media-thumb" key={item.id}>
              <img src={mediaUrl(item.url)} alt={item.filename} />
              <div className="media-thumb-actions">
                <button
                  className="btn btn-icon"
                  type="button"
                  title="Set as main image"
                  disabled={busy}
                  onClick={() => void run(() => mediaClient.primary(item.id))}
                >
                  <Star size={14} />
                </button>
                <button
                  className="btn btn-icon"
                  type="button"
                  title="Remove"
                  disabled={busy}
                  onClick={() => void run(() => mediaClient.remove(item.id))}
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
          <label className="media-thumb media-thumb-add">
            <ImagePlus size={18} />
            <span>Gallery</span>
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={busy}
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                e.target.value = '';
                if (files.length) {
                  void run(async () => {
                    for (const file of files) {
                      await mediaClient.upload('PRODUCT', productId, file);
                    }
                  });
                }
              }}
            />
          </label>
        </div>
      </div>
      {main ? (
        <div className="row-actions" style={{ justifyContent: 'flex-start', marginTop: 10 }}>
          <button className="btn" type="button" disabled={busy} onClick={() => void run(() => mediaClient.remove(main.id))}>
            <Trash2 size={14} /> Remove main image
          </button>
        </div>
      ) : null}

      <div className="media-video-block">
        <h4>
          <Video size={16} /> Product video
        </h4>
        {videos.length ? (
          <div className="media-video-grid">
            {videos.map((item) => {
              const embed = videoEmbed(item.url);
              return (
                <div className="media-video-card" key={item.id}>
                  {embed ? (
                    <iframe title={item.filename} src={embed} allow="accelerometer; autoplay; encrypted-media; picture-in-picture" allowFullScreen />
                  ) : (
                    <video src={mediaUrl(item.url)} controls />
                  )}
                  <button className="btn" type="button" disabled={busy} onClick={() => void run(() => mediaClient.remove(item.id))}>
                    Remove video
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No video yet. Upload MP4/WebM or paste a YouTube / Vimeo link.</p>
        )}
        <div className="media-video-add">
          <FileUploader
            accept="video/mp4,video/webm,video/quicktime"
            busy={busy}
            label="Upload video"
            onFile={(file) => void run(() => mediaClient.upload('PRODUCT', productId, file))}
          />
          <input
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            placeholder="https://youtube.com/watch?v=…"
          />
          <button
            className="btn btn-primary"
            type="button"
            disabled={busy || !videoUrl.trim()}
            onClick={() =>
              void run(async () => {
                await mediaClient.link('PRODUCT', productId, videoUrl.trim());
                setVideoUrl('');
              })
            }
          >
            Add video URL
          </button>
        </div>
      </div>
    </div>
  );
}
