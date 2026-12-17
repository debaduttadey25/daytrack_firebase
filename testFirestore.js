
import { db } from "./firebase";
import { collection, addDoc } from "firebase/firestore";

export async function testFirestore() {
    const docRef = await addDoc(collection(db, "users"), {
        name: "Debadutta",
        role: "developer",
        createdAt: new Date(),
    });

    console.log("Document created:", docRef.id);
}
