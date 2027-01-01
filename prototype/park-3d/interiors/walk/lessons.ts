import { residentByKey } from "./residents";
import questions from "../../locale/questions.json";
import { tr, english } from "../../locale";
import { lessons as chinese } from "./lessons-zh";
export type { Lesson } from "./lessons-zh";

export const lessons = { ...chinese };
if (english) {
  for (const [key, [zone, question, a, b, why]] of Object.entries(questions)) {
    lessons[key] = [zone, question, [a, b], lessons[key][3], why];
  }
}

for (const [key, resident] of residentByKey) lessons[key] = resident.lesson;

export function showLesson(box: HTMLElement, key: string, onAnswer: (correct: boolean) => void, replay: () => void) {
  const lesson = lessons[key];
  box.replaceChildren();
  if (!lesson) return;
  const [zone, q, options, right, why] = lesson;
  const desc = box.parentElement!.querySelector<HTMLElement>("[data-card-desc]")!;
  const title = box.parentElement!.querySelector("h3")!;
  title.textContent = zone;
  function button(text: string, click: () => void) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.onclick = click;
    box.append(b);
  }
  function ask() {
    desc.textContent = q;
    box.replaceChildren();
    options.forEach((answer, index) =>
      button(answer, () => {
        onAnswer(index === right);
        desc.textContent = (index === right ? tr("答对了！", "Correct! ") : tr("再仔细看，", "Look closer. ")) + why;
        box.replaceChildren();
        button(tr("再看一次", "Replay"), () => {
          replay();
          ask();
        });
        button(tr("继续参观", "Continue"), () => box.parentElement!.querySelector<HTMLButtonElement>(".walk-card-close")!.click());
      }),
    );
  }
  ask();
}
