import { useEffect, useState, type FormEvent } from 'react';
import { getCurrentUser, signInWithRedirect, signOut, fetchAuthSession } from 'aws-amplify/auth';
import { uploadData, getUrl, remove } from 'aws-amplify/storage';
import { generateClient } from 'aws-amplify/data';
import outputs from '../amplify_outputs.json';
import type { Schema } from '../amplify/data/resource';

const client = generateClient<Schema>();

interface GalleryItem {
  id: string;
  title: string;
  caption?: string | null;
  s3Key: string;
  imageUrl: string;
  uploadedBy?: string | null;
}

function getCleanRole(groups: string[]): 'Admin' | 'Member' {
  const realGroups = groups.filter((g) => !g.endsWith('_Google'));
  return realGroups.includes('Admins') ? 'Admin' : 'Member';
}

export default function App() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string>('');
  const [role, setRole] = useState<'Admin' | 'Member'>('Member');
  const [loadingAuth, setLoadingAuth] = useState(true);

  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  const [photos, setPhotos] = useState<GalleryItem[]>([]);
  const [restResponse, setRestResponse] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');

  const restApiUrl = (outputs as { custom?: { restApiUrl?: string } }).custom?.restApiUrl;

  async function loadPhotos() {
    const { data } = await client.models.Photo.list();
    const items: GalleryItem[] = await Promise.all(
      data.map(async (item) => {
        const urlResult = await getUrl({ path: item.s3Key });
        return {
          id: item.id,
          title: item.title,
          caption: item.caption,
          s3Key: item.s3Key,
          imageUrl: urlResult.url.toString(),
          uploadedBy: item.uploadedBy,
        };
      })
    );
    setPhotos(items);
  }

  useEffect(() => {
    let active = true;

    async function initSession() {
      try {
        const user = await getCurrentUser();
        const session = await fetchAuthSession();
        const idToken = session.tokens?.idToken;
        const rawGroups = (idToken?.payload['cognito:groups'] as string[] | undefined) ?? [];

        const emailOrId =
          (idToken?.payload.email as string | undefined) ??
          user.signInDetails?.loginId ??
          user.username;

        if (!active) return;
        setUserEmail(emailOrId);
        setCurrentUserId(emailOrId);
        setRole(getCleanRole(rawGroups));
        await loadPhotos();
      } catch {
        if (!active) return;
        setUserEmail(null);
        setCurrentUserId('');
        setRole('Member');
        setPhotos([]);
      } finally {
        if (active) {
          setLoadingAuth(false);
        }
      }
    }

    void initSession();

    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(e: FormEvent) {
    e.preventDefault();
    if (!file || !title.trim()) {
      setStatusMessage('Please add a photo title and select an image before uploading.');
      return;
    }

    setUploading(true);
    setStatusMessage('Uploading image to cloud storage...');

    try {
      const safeName = `${Date.now()}-${file.name.replace(/\s+/g, '-')}`;
      const path = `gallery/${safeName}`;

      await uploadData({
        path,
        data: file,
        options: {
          contentType: file.type,
        },
      }).result;

      await client.models.Photo.create({
        title: title.trim(),
        caption: caption.trim() || undefined,
        s3Key: path,
        uploadedBy: userEmail ?? 'Signed-in user',
      });

      setTitle('');
      setCaption('');
      setFile(null);
      setStatusMessage('Your photo is now live in CloudGallery.');
      await loadPhotos();
    } catch (err) {
      setStatusMessage(
        `Could not upload photo: ${err instanceof Error ? err.message : String(err)}`
      );
    } finally {
      setUploading(false);
    }
  }

  async function handleDeletePhoto(photo: GalleryItem) {
    const isOwner = Boolean(currentUserId && photo.uploadedBy === currentUserId);
    if (role !== 'Admin' && !isOwner) {
      setStatusMessage('You can only delete photos that you uploaded.');
      return;
    }

    try {
      await remove({ path: photo.s3Key });
      await client.models.Photo.delete({ id: photo.id });
      setStatusMessage(`Removed "${photo.title}" from the gallery.`);
      await loadPhotos();
    } catch (err) {
      setStatusMessage(
        `Could not delete photo: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  async function handleCallRestApi() {
    if (!restApiUrl) {
      setRestResponse('REST API endpoint is not configured yet.');
      return;
    }

    setRestResponse('Checking protected REST API endpoint...');
    try {
      const session = await fetchAuthSession();
      const token = session.tokens?.idToken?.toString();
      if (!token) {
        setRestResponse('Authentication token missing. Please sign in again.');
        return;
      }

      const res = await fetch(`${restApiUrl}/photos-info`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const text = await res.text();
      setRestResponse(`Authorized (${res.status}): ${text}`);
    } catch (err) {
      setRestResponse(`REST API check failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  if (loadingAuth) {
    return (
      <main style={{ maxWidth: 640, margin: '64px auto', padding: 24 }}>
        <h2>CloudGallery</h2>
        <p>Checking your session and loading workspace...</p>
      </main>
    );
  }

  if (!userEmail) {
    return (
      <main style={{ maxWidth: 520, margin: '64px auto', padding: 24 }}>
        <h1>CloudGallery</h1>
        <p>
          Welcome! Sign in with Google to upload photos to Amazon S3, browse the shared gallery, and
          test authenticated serverless APIs.
        </p>
        <button
          onClick={() => signInWithRedirect({ provider: 'Google' })}
          style={{ padding: '10px 18px', fontSize: 16, cursor: 'pointer' }}
        >
          Continue with Google
        </button>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 920, margin: '32px auto', padding: 24 }}>
      <header
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          paddingBottom: 16,
          borderBottom: '1px solid #e5e7eb',
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ margin: 0 }}>CloudGallery</h1>
          <p style={{ margin: '6px 0 0' }}>
            Welcome, <strong>{userEmail}</strong> — Account Role: <strong>{role}</strong>
          </p>
          <p style={{ margin: '4px 0 0', fontSize: 14, color: '#555' }}>
            {role === 'Admin'
              ? 'You have Admin permissions: you can upload photos, view the gallery, and delete any gallery item.'
              : 'You have Member permissions: you can upload photos, view the gallery, and delete your own uploaded photos.'}
          </p>
        </div>
        <button onClick={() => signOut()} style={{ padding: '8px 14px', cursor: 'pointer' }}>
          Sign out
        </button>
      </header>

      <section
        style={{
          border: '1px solid #d1d5db',
          borderRadius: 8,
          padding: 16,
          marginBottom: 24,
        }}
      >
        <h2 style={{ marginTop: 0 }}>Upload a Photo</h2>
        <form onSubmit={handleUpload} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            type="text"
            placeholder="Photo title (e.g., Sunset over Lahore)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <input
            type="text"
            placeholder="Short description or caption (optional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            required
          />
          <button
            type="submit"
            disabled={uploading}
            style={{ width: 180, padding: '8px 14px', cursor: 'pointer' }}
          >
            {uploading ? 'Uploading...' : 'Upload Photo'}
          </button>
        </form>
        {statusMessage && <p style={{ marginTop: 12, fontWeight: 500 }}>{statusMessage}</p>}
      </section>

      <section
        style={{
          border: '1px solid #d1d5db',
          borderRadius: 8,
          padding: 16,
          marginBottom: 24,
        }}
      >
        <h2 style={{ marginTop: 0 }}>Serverless REST API Check</h2>
        <p style={{ marginTop: 0, fontSize: 14, color: '#555' }}>
          Sends your Cognito JWT token to verify authenticated access to API Gateway + Lambda.
        </p>
        <button onClick={handleCallRestApi} style={{ padding: '8px 14px', cursor: 'pointer' }}>
          Verify Protected API
        </button>
        {restResponse && (
          <pre
            style={{
              background: '#111827',
              color: '#86efac',
              padding: 12,
              borderRadius: 6,
              marginTop: 12,
              overflowX: 'auto',
            }}
          >
            {restResponse}
          </pre>
        )}
      </section>

      <section>
        <h2>Shared Photo Gallery ({photos.length})</h2>
        {photos.length === 0 ? (
          <p>No photos uploaded yet. Upload your first image above to get started.</p>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
              gap: 16,
            }}
          >
            {photos.map((photo) => {
              const canDelete =
                role === 'Admin' || Boolean(currentUserId && photo.uploadedBy === currentUserId);

              return (
                <div
                  key={photo.id}
                  style={{
                    border: '1px solid #d1d5db',
                    borderRadius: 8,
                    padding: 12,
                  }}
                >
                  <img
                    src={photo.imageUrl}
                    alt={photo.title}
                    style={{
                      width: '100%',
                      height: 160,
                      objectFit: 'cover',
                      borderRadius: 6,
                    }}
                  />
                  <h3 style={{ margin: '10px 0 4px' }}>{photo.title}</h3>
                  {photo.caption && (
                    <p style={{ margin: '0 0 8px', fontSize: 14 }}>{photo.caption}</p>
                  )}
                  {photo.uploadedBy && (
                    <p
                      style={{
                        margin: '0 0 8px',
                        fontSize: 12,
                        color: '#6b7280',
                      }}
                    >
                      Uploaded by {photo.uploadedBy}
                    </p>
                  )}
                  {canDelete && (
                    <button
                      onClick={() => handleDeletePhoto(photo)}
                      style={{ padding: '6px 10px', cursor: 'pointer' }}
                    >
                      Delete Photo
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
