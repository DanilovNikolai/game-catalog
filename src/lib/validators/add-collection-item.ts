import { z } from "zod";
import { collectionItemSchema } from "./collection-item";

export const addCollectionItemSchema = z.intersection(
  collectionItemSchema,
  z.object({
    editionId: z.string().uuid(),
  }),
);
