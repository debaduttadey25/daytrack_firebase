
import { model } from "./firebase";

export async function testGemini() {
    const result = await model.generateContent(
        "Explain React in simple language."
    );

    return result.response.text();
}
