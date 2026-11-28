import { NextResponse } from "next/server";
import { addCollectionItemSchema } from "@/lib/validators/add-collection-item";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const session = await getSession();

    if (!session) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    let body: unknown;

    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
    }

    const validationResult = addCollectionItemSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        {
          message: "Validation error",
          errors: validationResult.error.flatten(),
        },
        { status: 400 },
      );
    }

    const validatedData = validationResult.data;

    const edition = await prisma.edition.findUnique({
      where: {
        id: validatedData.editionId,
      },
      select: {
        id: true,
        deletedAt: true,
      },
    });

    if (!edition) {
      return NextResponse.json(
        { message: "Edition not found" },
        { status: 404 },
      );
    }

    if (edition.deletedAt) {
      return NextResponse.json(
        { message: "Edition is deleted" },
        { status: 404 },
      );
    }

    const userCollection = await prisma.userCollection.findUnique({
      where: {
        userId,
      },
      select: {
        id: true,
      },
    });

    if (!userCollection) {
      return NextResponse.json(
        { message: "User collection not found" },
        { status: 404 },
      );
    }

    const itemData = {
      collectionId: userCollection.id,
      editionId: validatedData.editionId,

      conditionGrade: validatedData.conditionGrade,
      completeness: validatedData.completeness,
      personalRating: validatedData.personalRating,
      playStatus: validatedData.playStatus,

      acquiredAt: validatedData.acquiredAt
        ? (() => {
            const [day, month, year] = validatedData.acquiredAt.split(".");
            return new Date(`${year}-${month}-${day}T00:00:00.000Z`);
          })()
        : null,

      purchasePrice: validatedData.purchasePrice,
      purchaseCurrency: validatedData.purchaseCurrency,

      estimatedMarketValue: validatedData.estimatedMarketValue,
      marketValueCurrency: validatedData.estimatedMarketCurrency,

      editionTypeId: validatedData.collectionEditionTypeId,

      notes: validatedData.notes,
    };

    const item = await prisma.$transaction(async (tx) => {
      const createdItem = await tx.collectionItem.create({
        data: itemData,
      });

      await tx.wishlistItem.deleteMany({
        where: {
          userId,
          editionId: validatedData.editionId,
        },
      });

      return createdItem;
    });

    return NextResponse.json(
      {
        message: "Item added to collection",
        item,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}
