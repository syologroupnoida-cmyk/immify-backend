# Immify Frontend Notification Integration

This document describes how a web frontend should integrate with the notification system in `immify_backend`.

## 1. How delivery works

Every notification is stored in PostgreSQL before the backend emits it through Socket.IO.

```text
Business event
    -> save notification in PostgreSQL
    -> emit notification:new through Socket.IO
```

- When the user is online, Socket.IO delivers the new notification immediately.
- When the user is offline or the website is closed, the notification remains in PostgreSQL.
- On login, refresh, or reconnect, the frontend fetches stored notifications through the REST API.
- Socket.IO is the live-update channel. The REST API is the permanent source of truth.

## 2. URLs

Use separate values for the API base URL and Socket.IO origin.

```env
# Local example
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_SOCKET_URL=http://localhost:5000

# Production example
VITE_API_BASE_URL=https://api.example.com/api/v1
VITE_SOCKET_URL=https://api.example.com
```

Do not append `/api/v1` to the Socket.IO URL.

## 3. Install the frontend client

```bash
npm install socket.io-client
```

The backend currently uses Socket.IO 4.x, so a 4.x frontend client is recommended.

## 4. Authentication

All notification REST endpoints and the Socket.IO connection require the existing Immify access token.

REST requests use:

```http
Authorization: Bearer <accessToken>
```

Socket.IO uses the token in the authentication payload:

```js
import { io } from 'socket.io-client';

const socket = io(import.meta.env.VITE_SOCKET_URL, {
  auth: {
    token: accessToken,
  },
  autoConnect: false,
});
```

The backend validates the JWT and automatically joins the connection to the authenticated user's private room. The frontend must not send a user ID or room name.

## 5. Notification object

REST responses and `notification:new` use the same notification shape:

```ts
export type NotificationType =
  | 'KYC_SUBMITTED'
  | 'KYC_APPROVED'
  | 'KYC_REJECTED'
  | 'LEAD_ASSIGNED'
  | 'PAYMENT_STATUS_CHANGED';

export interface ImmifyNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  actionUrl: string | null;
  metadata: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
}
```

Treat `metadata` as optional supporting data. UI navigation should normally use `actionUrl`.

## 6. Recommended application startup sequence

After a successful login or when restoring an authenticated session:

1. Create and connect the Socket.IO client.
2. Register the `notification:new` listener.
3. Fetch notifications and unread count from the REST API.
4. Merge notifications by `id`.

Connecting before fetching reduces the chance of missing a notification created during initial page loading. Because the same notification can arrive from both REST and Socket.IO, always deduplicate by `notification.id`.

```js
const mergeNotifications = (current, incoming) => {
  const byId = new Map(current.map((item) => [item.id, item]));

  for (const item of incoming) {
    byId.set(item.id, item);
  }

  return [...byId.values()].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt),
  );
};
```

## 7. Socket.IO integration

```js
import { io } from 'socket.io-client';

export const createNotificationSocket = ({ socketUrl, accessToken, onNotification }) => {
  const socket = io(socketUrl, {
    autoConnect: false,
    auth: { token: accessToken },
  });

  socket.on('notification:new', (notification) => {
    onNotification(notification);
  });

  socket.on('connect_error', (error) => {
    console.error('Notification socket connection failed:', error.message);
  });

  socket.connect();
  return socket;
};
```

The backend emits this event:

```text
notification:new
```

When it arrives:

- Insert or merge the notification using its `id`.
- Increase the unread badge only if this ID was not already present and `readAt` is `null`.
- Optionally show a toast.
- Do not mark it as read automatically.

### Access-token refresh

Socket.IO authentication is checked when the connection is established. After refreshing the access token, reconnect with the new token:

```js
socket.auth = { token: newAccessToken };
socket.disconnect().connect();
```

### Logout and cleanup

Remove listeners and disconnect on logout or component/provider cleanup:

```js
socket.off('notification:new');
socket.off('connect_error');
socket.disconnect();
```

Do not create a new socket on every component render. Keep one connection in an authentication or notification provider.

## 8. REST endpoints

### List notifications

```http
GET /api/v1/notifications?take=20&skip=0
Authorization: Bearer <accessToken>
```

Optional query parameters:

| Parameter | Values | Default |
|---|---|---|
| `take` | Integer from 1 to 100 | `20` |
| `skip` | Integer 0 or greater | `0` |
| `unreadOnly` | `true` or `false` | `false` |
| `type` | One of the supported notification types | All types |

Response:

```json
{
  "success": true,
  "message": "Notifications retrieved.",
  "data": {
    "items": [],
    "total": 0,
    "unreadCount": 0,
    "take": 20,
    "skip": 0
  }
}
```

`total` is the number matching the active list filters. `unreadCount` is the user's total unread count across all notification types.

### Get unread count

```http
GET /api/v1/notifications/unread-count
Authorization: Bearer <accessToken>
```

```json
{
  "success": true,
  "message": "Unread notification count retrieved.",
  "data": {
    "unreadCount": 3
  }
}
```

### Mark one notification as read

```http
PATCH /api/v1/notifications/:notificationId/read
Authorization: Bearer <accessToken>
```

The response contains the updated notification. This endpoint is idempotent: calling it for an already-read notification still succeeds.

### Mark all notifications as read

```http
PATCH /api/v1/notifications/read-all
Authorization: Bearer <accessToken>
```

```json
{
  "success": true,
  "message": "All notifications marked as read.",
  "data": {
    "updatedCount": 3
  }
}
```

### Delete a notification

```http
DELETE /api/v1/notifications/:notificationId
Authorization: Bearer <accessToken>
```

```json
{
  "success": true,
  "message": "Notification deleted.",
  "data": {
    "deleted": true
  }
}
```

Users can read, update, or delete only their own notifications.

## 9. Example API client

```js
const request = async (path, { accessToken, method = 'GET' } = {}) => {
  const response = await fetch(`${import.meta.env.VITE_API_BASE_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  const body = await response.json();
  if (!response.ok) throw new Error(body.message || 'Notification request failed');
  return body.data;
};

export const notificationApi = {
  list: (accessToken, query = '') =>
    request(`/notifications${query ? `?${query}` : ''}`, { accessToken }),

  unreadCount: (accessToken) =>
    request('/notifications/unread-count', { accessToken }),

  markRead: (accessToken, notificationId) =>
    request(`/notifications/${notificationId}/read`, {
      accessToken,
      method: 'PATCH',
    }),

  markAllRead: (accessToken) =>
    request('/notifications/read-all', { accessToken, method: 'PATCH' }),

  remove: (accessToken, notificationId) =>
    request(`/notifications/${notificationId}`, {
      accessToken,
      method: 'DELETE',
    }),
};
```

## 10. React integration example

The following example shows the state-management pattern. Adapt it to Redux, Zustand, TanStack Query, or the project's existing state layer.

```jsx
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { notificationApi } from './notificationApi';

export const NotificationContext = createContext(null);

export function NotificationProvider({ accessToken, children }) {
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const knownIds = useRef(new Set());

  const addOrReplace = useCallback((notification) => {
    const isNew = !knownIds.current.has(notification.id);
    knownIds.current.add(notification.id);
    setItems((current) => mergeNotifications(current, [notification]));
    if (isNew && !notification.readAt) {
      setUnreadCount((count) => count + 1);
    }
  }, []);

  useEffect(() => {
    if (!accessToken) {
      setItems([]);
      setUnreadCount(0);
      knownIds.current.clear();
      return undefined;
    }

    const socket = io(import.meta.env.VITE_SOCKET_URL, {
      autoConnect: false,
      auth: { token: accessToken },
    });

    socket.on('notification:new', addOrReplace);
    socket.connect();

    notificationApi.list(accessToken, 'take=20&skip=0')
      .then((data) => {
        data.items.forEach((item) => knownIds.current.add(item.id));
        setItems((current) => mergeNotifications(current, data.items));
        setUnreadCount(data.unreadCount);
      })
      .catch(console.error);

    return () => {
      socket.off('notification:new', addOrReplace);
      socket.disconnect();
    };
  }, [accessToken, addOrReplace]);

  const markRead = useCallback(async (notificationId) => {
    const updated = await notificationApi.markRead(accessToken, notificationId);
    const countData = await notificationApi.unreadCount(accessToken);
    setItems((current) => current.map((item) =>
      item.id === updated.id ? updated : item));
    setUnreadCount(countData.unreadCount);
  }, [accessToken]);

  const value = useMemo(() => ({ items, unreadCount, markRead }),
    [items, unreadCount, markRead]);

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}
```

The example refreshes the unread count after marking an item read, keeping local state aligned with the database even after repeated calls or activity in another browser tab.

## 11. Supported events and navigation

| Type | Recipient | Current `actionUrl` |
|---|---|---|
| `KYC_SUBMITTED` | Active admins and super admins | `/admin/vendor-kyc/:vendorUserId` |
| `KYC_APPROVED` | Vendor | `/vendor/kyc` |
| `KYC_REJECTED` | Vendor | `/vendor/kyc` |
| `LEAD_ASSIGNED` | Vendor | `/vendor/leads/purchased/:leadId` |
| `PAYMENT_STATUS_CHANGED` | Vendor | `/vendor/payments/:orderId` |

These are frontend paths, not API endpoints. The frontend router should either support them directly or map them to the correct screens.

## 12. UI behavior recommendations

- Show an unread badge using `unreadCount`.
- Sort newest notifications first.
- Style unread items when `readAt === null`.
- Mark a notification read when the user opens it, not when it merely arrives.
- Navigate to `actionUrl` when it is present.
- Use pagination or infinite scrolling with `take` and `skip`.
- Deduplicate all REST and socket results by `id`.
- Refetch the first page and unread count after a reconnect if the browser was offline.
- Use the REST result to correct any local unread-count drift.

## 13. Error and reconnect handling

- `401`: access token is missing, invalid, or expired. Refresh/login, then reconnect Socket.IO with the new token.
- `404`: the notification does not exist or does not belong to the authenticated user.
- Socket `connect_error` with `Authentication required.`: no token was supplied.
- Socket `connect_error` with `Invalid or expired access token.`: refresh the token and reconnect.

Socket.IO automatically attempts reconnection for ordinary network interruptions. After reconnection, refetch notifications because live events emitted while the user was disconnected are recovered from PostgreSQL through REST, not replayed by Socket.IO.

## 14. Production proxy requirement

If Nginx proxies the API, it must allow WebSocket upgrades for the Socket.IO path. A typical location block is:

```nginx
location /socket.io/ {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
}
```

The exact upstream port must match the deployed Immify backend.

## 15. Frontend acceptance checklist

- Login creates one authenticated Socket.IO connection.
- Refreshing the page loads stored notifications from REST.
- `notification:new` updates the list and badge immediately.
- Reconnecting after being offline refetches stored notifications.
- Duplicate notification IDs appear only once.
- Opening an unread item calls the mark-read endpoint.
- “Mark all as read” updates both server and local state.
- Logout disconnects the socket and clears notification state.
- A refreshed access token is applied by reconnecting the socket.
- `actionUrl` opens the expected frontend screen.

