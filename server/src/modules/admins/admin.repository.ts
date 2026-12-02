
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
