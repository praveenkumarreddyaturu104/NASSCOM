# IMovies Database Schema & Indexing

All collections use Mongoose 8 with `{ timestamps: true }`.

```mermaid
erDiagram
    USER ||--o{ BOOKING : places
    MOVIE ||--o{ SHOW : screened_in
    THEATRE ||--o{ SCREEN : contains
    THEATRE ||--o{ SHOW : hosts
    SHOW ||--o{ BOOKING : receives
    USER ||--o{ SHOW : holds_seats_on
    USER ||--o{ BOOKING : checks_in

    USER {
        ObjectId _id PK
        String name
        String email UK
        String password
        String role "user | admin"
        String phone
        String avatar
    }

    MOVIE {
        ObjectId _id PK
        String title
        String description
        String[] genres
        String[] languages
        Number duration
        Date releaseDate
        String certificate "U | UA | A"
        Number rating
        Object[] cast
        String director
        Object poster "url, publicId"
        Object backdrop "url, publicId"
        String status "now_showing | upcoming | archived"
    }

    THEATRE {
        ObjectId _id PK
        String name
        String city
        String address
        String[] amenities
        Screen[] screens "embedded subdocs"
    }

    SHOW {
        ObjectId _id PK
        ObjectId movie FK
        ObjectId theatre FK
        ObjectId screenId
        Date startTime
        Date endTime
        String language
        String format "2D | 3D | IMAX"
        Object pricing "standard, premium, recliner"
        ShowSeat[] seats "seatId, category, price, status, heldBy, heldUntil, booking"
        String status "scheduled | cancelled | completed"
    }

    BOOKING {
        ObjectId _id PK
        String bookingRef UK
        ObjectId user FK
        ObjectId show FK
        Object movie "denormalized snapshot"
        Object theatre "denormalized snapshot"
        Date showStartTime
        BookedSeat[] seats
        Object amounts "subtotal, convenienceFee, tax, total"
        String status "pending | confirmed | cancelled | expired"
        Object payment "orderId, paymentId, signature, status, refundId"
        Date holdExpiresAt
        String qrToken
        Boolean checkedIn
        Date checkedInAt
        ObjectId checkedInBy FK
    }
```

## Indexes Summary

- **User:** unique index on `email`.
- **Movie:** text index on `{ title: 'text', genres: 'text', 'cast.name': 'text' }` (with `language_override: 'textLanguage'`); compound index `{ status: 1, releaseDate: -1 }`.
- **Theatre:** compound index `{ city: 1, name: 1 }`.
- **Show:** `{ movie: 1, startTime: 1, status: 1 }`, `{ theatre: 1, screenId: 1, startTime: 1, endTime: 1 }`, and `{ 'seats.status': 1, 'seats.heldUntil': 1 }` (for expiry sweep).
- **Booking:** unique index on `bookingRef`, `{ user: 1, createdAt: -1 }`, `{ show: 1, status: 1 }`, `{ status: 1, holdExpiresAt: 1 }`.
