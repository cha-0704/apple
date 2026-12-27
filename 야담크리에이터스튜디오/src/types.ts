export interface Scene {
  sceneNumber: number;
  title: string;
  imagePrompt: string;       // English prompt optimized for DALL-E/Midjourney
  visualDescription: string; // Korean description of the visuals
  narration: string;         // Korean storytelling narration (Yadam voice style)
  editingGuide: string;      // CapCut editing directions (motions, SFX, BGM)
}

export interface StoryboardSeries {
  id: string;
  title: string;
  tagline: string;          // Strong hook / clickbait title in Korean
  summary: string;
  category: string;         // e.g., '지혜/유머' (Wisdom/Humor), '괴담/공포' (Ghost/Horror), '교훈/반전' (Moral/Twist)
  scenes: Scene[];
}

export interface WorkflowAnalysisStep {
  title: string;
  subtitle: string;
  toolName: string;
  description: string;
  keyAction: string;
  tips: string[];
}
