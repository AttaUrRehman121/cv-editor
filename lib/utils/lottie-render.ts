import lottie from "lottie-web";

export async function renderLottieToDataUrl(
  url: string,
  width: number = 200,
  height: number = 200
): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("Lottie rendering requires a browser environment.");
  }

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error("Failed to fetch Lottie animation.");
  }

  const animationData = await response.json();

  const container = document.createElement("div");
  container.style.width = `${width}px`;
  container.style.height = `${height}px`;
  container.style.position = "fixed";
  container.style.left = "-9999px";
  container.style.top = "-9999px";

  document.body.appendChild(container);

  try {
    const animation = lottie.loadAnimation({
      container,
      renderer: "canvas",
      loop: false,
      autoplay: false,
      animationData,
    });

    await new Promise<void>((resolve) => {
      animation.addEventListener("DOMLoaded", () => resolve());
    });

    const midFrame = Math.floor(animation.totalFrames / 2);
    animation.goToAndStop(midFrame, true);

    const canvas = container.querySelector("canvas");
    if (!canvas) {
      throw new Error("Failed to render Lottie canvas.");
    }

    return canvas.toDataURL("image/png");
  } finally {
    container.remove();
  }
}
