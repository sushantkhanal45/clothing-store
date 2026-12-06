
import { Admin } from "./admin.model.js";

export class AdminRepository {
  async findByEmail(email: string) {
    return Admin.findOne({
      email: email.toLowerCase().trim(),
    }).select("+passwordHash");
  }

  async findActiveById(adminId: string) {
    return Admin.findOne({
      _id: adminId,
      status: "ACTIVE",
    });
  }

  async create(data: {
    name: string;
    email: string;
    passwordHash: string;
  }) {
    return Admin.create({
      name: data.name.trim(),
      email: data.email.toLowerCase().trim(),
      passwordHash: data.passwordHash,
      status: "ACTIVE",
    });
  }

  async findActiveByIdWithPassword(adminId: string) {
    return Admin.findOne({
      _id: adminId,
      status: "ACTIVE",
    }).select("+passwordHash");
  }

  /**
   * Saves the new password and raises the session version, which signs out every other device.
   * A reset link sent earlier stops working too: it was for the password just replaced.
   */
  async updatePassword(adminId: string, passwordHash: string) {
    return Admin.findByIdAndUpdate(
      adminId,
      { $set: { passwordHash, passwordChangedAt: new Date(), passwordReset: null }, $inc: { sessionVersion: 1 } },
      { returnDocument: "after" },
    );
  }

  /** For "forgot password": the admin with this email, with any reset link already sent. */
  async findByEmailForReset(email: string) {
    return Admin.findOne({
      email: email.toLowerCase().trim(),
    }).select("+passwordReset");
  }

  /**
   * Remembers a new reset link (only its token's hash), replacing any earlier one, unless one was
   * asked for after `notAskedSince`. Checked and saved in one step, so two requests at once can't
   * both send an email. True when saved.
   */
  async startPasswordReset(adminId: string, tokenHash: string, expiresAt: Date, notAskedSince: Date) {
    const result = await Admin.updateOne(
      {
        _id: adminId,
        $or: [{ passwordReset: null }, { "passwordReset.requestedAt": { $lte: notAskedSince } }],
      },
      { $set: { passwordReset: { tokenHash, expiresAt, requestedAt: new Date() } } },
    );
    return result.modifiedCount === 1;
  }

  /**
   * Sets a new password for the active admin whose unexpired reset link has this token hash, in
   * one step, so a link works once. Signs out every device, like changing the password.
   * Null when no link matches.
   */
  async resetPassword(tokenHash: string, passwordHash: string) {
    return Admin.findOneAndUpdate(
      { "passwordReset.tokenHash": tokenHash, "passwordReset.expiresAt": { $gt: new Date() }, status: "ACTIVE" },
      {
        $set: { passwordHash, passwordChangedAt: new Date(), passwordReset: null },
        $inc: { sessionVersion: 1 },
      },
      { returnDocument: "after" },
    );
  }

  async updateLastLogin(adminId: string) {
    return Admin.findByIdAndUpdate(
      adminId,
      { lastLoginAt: new Date() },
      { returnDocument: "after" },
    );
  }

  async existsByEmail(email: string) {
    return Admin.exists({
      email: email.toLowerCase().trim(),
    });
  }
}

export const adminRepository = new AdminRepository();
