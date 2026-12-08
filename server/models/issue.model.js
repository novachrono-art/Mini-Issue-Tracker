import mongoose from 'mongoose';

export const ISSUE_PRIORITIES = Object.freeze(['Low', 'Medium', 'High']);
export const ISSUE_STATUSES = Object.freeze(['Open', 'In Progress', 'Resolved']);

/**
 * Issue Mongoose Schema
 * -----------------------------------------------------------------------------
 * System Design — Indexing Strategy:
 * 1. Single-field index on `userId` (`index: true`) isolates per-user queries.
 * 2. Compound ESR (Equality, Sort, Range) Index:
 *    `{ userId: 1, status: 1, priority: 1, createdAt: -1 }`
 *    - Equality fields (`userId`, `status`, `priority`) lead the B-Tree key,
 *      followed by the sort key (`createdAt: -1`).
 *    - Reduces query complexity from O(N) collection scans (COLLSCAN) to
 *      O(log N) index scans (IXSCAN) without in-memory sorting.
 * 3. Prefix index `{ userId: 1, title: 1 }` assists user-scoped title lookups.
 */
const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Issue title is required.'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters long.'],
      maxlength: [150, 'Title cannot exceed 150 characters.'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required.'],
      trim: true,
      minlength: [1, 'Description cannot be empty.'],
      maxlength: [5000, 'Description cannot exceed 5000 characters.'],
    },
    priority: {
      type: String,
      enum: {
        values: ISSUE_PRIORITIES,
        message: 'Priority must be one of: Low, Medium, High.',
      },
      default: 'Medium',
    },
    status: {
      type: String,
      enum: {
        values: ISSUE_STATUSES,
        message: 'Status must be one of: Open, In Progress, Resolved.',
      },
      default: 'Open',
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Issue owner (userId) is required.'],
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret) {
        ret.id = String(ret._id);
        ret.userId = String(ret.userId);
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound ESR index for O(log N) filtered & sorted user issue queries
issueSchema.index({ userId: 1, status: 1, priority: 1, createdAt: -1 });

// User-scoped title index for title searches
issueSchema.index({ userId: 1, title: 1 });

const Issue = mongoose.models.Issue || mongoose.model('Issue', issueSchema);

export default Issue;
