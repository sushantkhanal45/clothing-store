import { model, Schema, type InferSchemaType } from "mongoose";

export const HOMEPAGE_CONFIGURATION_ID = "homepage";

const homepageConfigurationSchema = new Schema(
  {
    _id: {
      type: String,
      default: HOMEPAGE_CONFIGURATION_ID,
    },

    configuration: {
      type: Schema.Types.Mixed,
      required: true,
    },

    updatedBy: {
      id: {
        type: Schema.Types.ObjectId,
        ref: "Admin",
      },

      name: {
        type: String,
      },
    },
  },
  {
    timestamps: true,
    versionKey: false,
    minimize: false,
  },
);

export type HomepageConfigurationRecord =
  InferSchemaType<typeof homepageConfigurationSchema> & {
    _id: string;
    updatedAt?: Date;
  };

export const HomepageConfigurationModel = model(
  "HomepageConfiguration",
  homepageConfigurationSchema,
);