import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const SITE_URL = window.location.origin;

const FULL_PUBLISH_SCHEMA = (siteUrl: string) => JSON.stringify({
  openapi: "3.1.0",
  info: {
    title: "Trichy Insight CMS API",
    description: "Publish Tamil news articles directly from Custom GPT to Trichy Insight",
    version: "2.0.0",
  },
  servers: [{ url: siteUrl }],
  paths: {
    "/api/gpt/full-publish": {
      post: {
        operationId: "fullPublish",
        summary: "Publish a complete news article",
        description: "Save and immediately publish a Tamil news article. Accepts title, content, summary, category, image_prompt, and reel_script.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title", "content", "category"],
                properties: {
                  title: { type: "string", description: "Tamil article headline" },
                  content: { type: "string", description: "Full Tamil article body (300+ words)" },
                  summary: { type: "string", description: "2-3 sentence Tamil summary for social media" },
                  category: {
                    type: "string",
                    description: "Tamil category",
                    enum: ["விபத்து", "குற்றம்", "அரசியல்", "அவசரம்", "பொது"],
                  },
                  image_prompt: { type: "string", description: "DALL-E image prompt for news poster (9:16 black-gold)" },
                  reel_script: { type: "string", description: "20-30 second spoken Tamil script for Reels" },
                },
              },
            },
          },
        },
        responses: {
          "201": {
            description: "Article published successfully",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    success: { type: "boolean" },
                    articleId: { type: "string" },
                    slug: { type: "string" },
                    admin_url: { type: "string" },
                  },
                },
              },
            },
          },
          "400": { description: "Missing required fields (title, content, or category)" },
          "401": { description: "Invalid or missing API key" },
          "500": { description: "Server error" },
        },
        security: [{ bearerAuth: [] }],
      },
    },
    "/api/gpt/articles": {
      post: {
        operationId: "createArticle",
        summary: "Create article (advanced, with draft option)",
        description: "Create an article with full control. Use full-publish for simpler one-step publishing.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["title", "content", "category"],
                properties: {
                  title: { type: "string" },
                  content: { type: "string" },
                  category: { type: "string" },
                  excerpt: { type: "string" },
                  cover_image_url: { type: "string" },
                  meta_title: { type: "string" },
                  meta_description: { type: "string" },
                  meta_keywords: { type: "array", items: { type: "string" } },
                  is_published: { type: "boolean", default: false },
                  slug: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          "201": { description: "Article created" },
          "401": { description: "Invalid API key" },
        },
        security: [{ bearerAuth: [] }],
      },
      get: {
        operationId: "listArticles",
        summary: "List recent articles",
        parameters: [{ name: "limit", in: "query", schema: { type: "integer", default: 10, maximum: 20 } }],
        responses: { "200": { description: "List of articles" } },
        security: [{ bearerAuth: [] }],
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        description: "Use the GPT_API_KEY secret value as your Bearer token",
      },
    },
  },
}, null, 2);

const CURL_FULL_PUBLISH = (siteUrl: string) =>
  `curl -X POST ${siteUrl}/api/gpt/full-publish \\
  -H "Authorization: Bearer YOUR_GPT_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "title": "Test News",
    "content": "Test content body here.",
    "summary": "Test summary",
    "category": "பொது",
    "image_prompt": "Black-gold 9:16 poster with test scene",
    "reel_script": "திருச்சியில் இப்போ நடந்த சம்பவம்..."
  }'`;

const JSON_TEMPLATES = [
  {
    label: "Accident / விபத்து",
    color: "text-red-500",
    json: JSON.stringify({
      title: "திருச்சி மணலூர் சாலையில் கோர விபத்து: 2 பேர் பலி",
      content: "திருச்சி மணலூர் தேசிய நெடுஞ்சாலையில் இன்று அதிகாலை ஒரு கார் மற்றும் லாரி நேருக்கு நேர் மோதின. இந்த விபத்தில் கார் பயணிகளான 2 பேர் உடனடியாக உயிரிழந்தனர்...\n\n[300+ words full article in Tamil here]",
      summary: "திருச்சி மணலூரில் கோர சாலை விபத்தில் 2 பேர் உயிரிழந்தனர். காயமடைந்த 3 பேர் மருத்துவமனையில் அனுமதிக்கப்பட்டனர்.",
      category: "விபத்து",
      cover_image_url: "https://example.com/accident-image.jpg",
      image_prompt: "Breaking news black and gold 9:16 Tamil news poster, accident scene on highway, emergency vehicles, dramatic lighting",
      reel_script: "திருச்சியில் இன்று அதிகாலை நடந்த கோர விபத்தில் இரண்டு பேர் உயிரிழந்தனர். மணலூர் தேசிய நெடுஞ்சாலையில்..."
    }, null, 2),
  },
  {
    label: "Politics / அரசியல்",
    color: "text-blue-500",
    json: JSON.stringify({
      title: "திருச்சி மாவட்டத்தில் புதிய திட்டம் தொடங்கியது: அமைச்சர் அறிவிப்பு",
      content: "திருச்சி மாவட்டத்தில் கிராம மக்களுக்காக புதிய நலத்திட்டம் இன்று அமைச்சரால் தொடங்கி வைக்கப்பட்டது...\n\n[300+ words full article in Tamil here]",
      summary: "திருச்சி மாவட்ட மக்களுக்கான புதிய நலத்திட்டத்தை அமைச்சர் இன்று தொடக்கி வைத்தார். 500 குடும்பங்கள் பயனடைவர்.",
      category: "அரசியல்",
      image_prompt: "Official government scheme launch, Tamil Nadu, formal event stage with banner, gold border news poster 9:16",
      reel_script: "திருச்சி மாவட்ட மக்களுக்கு அரசு புதிய திட்டம். இதனால் 500 குடும்பங்கள் நேரடி பயன் பெறுவர்..."
    }, null, 2),
  },
  {
    label: "Crime / குற்றம்",
    color: "text-orange-500",
    json: JSON.stringify({
      title: "திருச்சியில் நகை கடை கொள்ளை: 3 பேர் கைது",
      content: "திருச்சி நகரின் மத்திய பகுதியில் உள்ள நகை கடையில் நேற்று இரவு திடீர் கொள்ளை நடந்தது. சுமார் 10 லட்சம் மதிப்பிலான நகைகள் கொள்ளை போனதாக கடை உரிமையாளர் புகார் அளித்தார்...\n\n[300+ words full article in Tamil here]",
      summary: "திருச்சி நகர் நகை கடையில் 10 லட்சம் மதிப்பிலான நகைகள் கொள்ளை. 3 கொள்ளையர்கள் போலீஸால் கைது செய்யப்பட்டனர்.",
      category: "குற்றம்",
      image_prompt: "Crime alert red and black Tamil news poster 9:16, police investigation, jewelry heist, breaking news banner",
      reel_script: "திருச்சியில் நடந்த நகை கடை கொள்ளையில் 3 பேர் கைது. 10 லட்சம் மதிப்பிலான நகைகள் மீட்கப்பட்டன..."
    }, null, 2),
  },
  {
    label: "General / பொது",
    color: "text-green-500",
    json: JSON.stringify({
      title: "திருச்சி பொது செய்தி தலைப்பு",
      content: "முழுமையான செய்தி உள்ளடக்கம் இங்கே. குறைந்தது 300 வார்த்தைகளில் தமிழில் எழுதவும்...\n\n[Full article body]",
      summary: "2-3 வாக்கியங்களில் செய்தி சுருக்கம். சமூக வலைதளங்களில் பகிர்வதற்கு உகந்தது.",
      category: "பொது",
      cover_image_url: null,
      image_prompt: "Black gold 9:16 Tamil news poster, city of Trichy background, clean professional typography",
      reel_script: "20-30 வினாடிகளில் பேசக்கூடிய ஸ்கிரிப்ட். தெளிவான தமிழில் எழுதவும்."
    }, null, 2),
  },
];

export default function AdminGPTPanel() {
  const [copied, setCopied] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState(0);

  const copy = (text: string, label: string) => {
    void navigator.clipboard.writeText(text).then(() => {
      setCopied(label);
      setTimeout(() => setCopied(null), 2000);
    });
  };

  const schema = FULL_PUBLISH_SCHEMA(SITE_URL);
  const curlCmd = CURL_FULL_PUBLISH(SITE_URL);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Custom GPT Integration</h2>
        <p className="text-muted-foreground text-sm mt-1">
          Connect your Custom GPT to publish Tamil news articles directly to the CMS.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Primary Endpoint</CardTitle>
          </CardHeader>
          <CardContent>
            <code className="text-xs break-all font-semibold">{SITE_URL}/api/gpt/full-publish</code>
            <Badge className="mt-2 block w-fit" variant="default">POST</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Authentication</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary">Bearer Token</Badge>
            <p className="text-xs text-muted-foreground mt-1">Set <code className="bg-muted px-1 rounded">GPT_API_KEY</code> in Replit Secrets</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Input Fields</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-1">
            {["title", "content", "summary", "category", "image_prompt", "reel_script"].map(f => (
              <Badge key={f} variant="outline" className="text-xs">{f}</Badge>
            ))}
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="setup">
        <TabsList>
          <TabsTrigger value="setup">Setup Guide</TabsTrigger>
          <TabsTrigger value="schema">OpenAPI Schema</TabsTrigger>
          <TabsTrigger value="test">Test cURL</TabsTrigger>
          <TabsTrigger value="templates">JSON Templates</TabsTrigger>
          <TabsTrigger value="flow">Full Flow</TabsTrigger>
        </TabsList>

        <TabsContent value="setup">
          <Card>
            <CardContent className="space-y-4 pt-4 text-sm">
              {[
                {
                  step: 1,
                  title: "Set Replit Secrets",
                  desc: <>Add <code className="bg-muted px-1 rounded">GPT_API_KEY</code> (any strong random string you choose) and <code className="bg-muted px-1 rounded">SUPABASE_SERVICE_ROLE_KEY</code> (from Supabase → Settings → API) in Replit Secrets, then restart the API server.</>,
                },
                {
                  step: 2,
                  title: "Open your Custom GPT editor",
                  desc: "Go to chatgpt.com → My GPTs → your GPT → Edit → Configure → Add actions.",
                },
                {
                  step: 3,
                  title: "Authentication → Bearer Token",
                  desc: <>Set Authentication to <strong>API Key</strong>, Auth type: <strong>Bearer</strong>, and paste your <code className="bg-muted px-1 rounded">GPT_API_KEY</code> value.</>,
                },
                {
                  step: 4,
                  title: "Paste the OpenAPI Schema",
                  desc: "Click the Schema tab above, copy the schema, and paste it into the Schema field in the Actions panel.",
                },
                {
                  step: 5,
                  title: "Test with cURL",
                  desc: "Use the Test tab above to run a quick curl command and verify 201 response with success: true.",
                },
              ].map(({ step, title, desc }) => (
                <div key={step} className="flex gap-3">
                  <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-bold">{step}</div>
                  <div>
                    <p className="font-medium">{title}</p>
                    <p className="text-muted-foreground">{desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schema">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">OpenAPI Schema</CardTitle>
                <Button size="sm" variant="outline" onClick={() => copy(schema, "schema")}>
                  {copied === "schema" ? "✓ Copied!" : "Copy Schema"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Paste this into Custom GPT → Add actions → Schema field</p>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted rounded-lg p-4 text-xs overflow-auto max-h-96 select-all whitespace-pre-wrap">
                {schema}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="test">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Test with cURL</CardTitle>
                <Button size="sm" variant="outline" onClick={() => copy(curlCmd, "curl")}>
                  {copied === "curl" ? "✓ Copied!" : "Copy cURL"}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">Run this in your terminal — expect HTTP 201 with <code>{"{ success: true, articleId: \"...\" }"}</code></p>
            </CardHeader>
            <CardContent>
              <pre className="bg-muted rounded-lg p-4 text-xs overflow-auto select-all whitespace-pre-wrap">
                {curlCmd}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Import JSON Templates</CardTitle>
              <p className="text-xs text-muted-foreground">
                Copy a category template and paste into your Custom GPT instructions as an example. Replace placeholder text with real content.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {JSON_TEMPLATES.map((t, i) => (
                  <button
                    key={t.label}
                    onClick={() => setSelectedTemplate(i)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                      selectedTemplate === i
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted border-transparent hover:border-border"
                    }`}
                  >
                    <span className={selectedTemplate === i ? "" : t.color}>{t.label}</span>
                  </button>
                ))}
              </div>

              <div className="relative">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Example payload — {JSON_TEMPLATES[selectedTemplate].label}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => copy(JSON_TEMPLATES[selectedTemplate].json, `tpl-${selectedTemplate}`)}
                    className="h-7 text-xs"
                  >
                    {copied === `tpl-${selectedTemplate}` ? "✓ Copied!" : "Copy JSON"}
                  </Button>
                </div>
                <pre className="bg-muted rounded-lg p-4 text-xs overflow-auto max-h-96 select-all whitespace-pre-wrap font-mono">
                  {JSON_TEMPLATES[selectedTemplate].json}
                </pre>
              </div>

              <div className="p-3 rounded-lg border border-blue-500/30 bg-blue-500/5 text-xs space-y-1">
                <p className="font-medium text-blue-700 dark:text-blue-400">How to use these templates:</p>
                <ol className="list-decimal list-inside text-muted-foreground space-y-1">
                  <li>Choose the category that matches your news story</li>
                  <li>Copy the JSON and paste it into your GPT system prompt as the output format example</li>
                  <li>Tell your GPT: "Always output ONLY a JSON object in this exact format — no extra text"</li>
                  <li>When your GPT publishes, the CMS auto-posts to Facebook and pings Google News</li>
                </ol>
              </div>

              <div className="p-3 rounded-lg border border-green-500/30 bg-green-500/5 text-xs">
                <p className="font-medium text-green-700 dark:text-green-400">Auto-triggers on publish:</p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {["Facebook Page post", "Google News sitemap ping"].map(item => (
                    <span key={item} className="px-2 py-0.5 rounded bg-green-500/10 text-green-700 dark:text-green-400 border border-green-500/20">{item}</span>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="flow">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Full Automation Flow</CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-3">
              <p className="text-muted-foreground">Your Custom GPT should follow this flow:</p>
              <div className="space-y-2">
                {[
                  { icon: "1️⃣", label: "Cron / trigger", desc: "GPT fetches or receives a news tip / URL" },
                  { icon: "2️⃣", label: "GPT generates JSON", desc: "Outputs strict JSON with title, content, summary, category, image_prompt, reel_script" },
                  { icon: "3️⃣", label: "POST /api/gpt/full-publish", desc: "Sends JSON to this CMS with Bearer token — article saved as PUBLISHED" },
                  { icon: "4️⃣", label: "Auto Facebook post", desc: "Server auto-posts to Facebook Page using Facebook_Page_Access_Token (non-blocking)" },
                  { icon: "5️⃣", label: "Google News ping", desc: "Server pings google.com/ping?sitemap= so new article is indexed within minutes" },
                  { icon: "6️⃣", label: "CMS returns result", desc: "Response: { success: true, articleId, slug, auto_social: { facebook: true, google_news_ping: true } }" },
                  { icon: "7️⃣", label: "Poster & Reel (future)", desc: "image_prompt and reel_script stored for automated poster/reel generation pipeline" },
                ].map(({ icon, label, desc }) => (
                  <div key={label} className="flex gap-3 p-3 rounded-lg bg-muted/50">
                    <span className="text-lg">{icon}</span>
                    <div>
                      <p className="font-medium">{label}</p>
                      <p className="text-muted-foreground text-xs">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 p-3 rounded-lg border border-yellow-500/30 bg-yellow-500/5 text-xs">
                <strong>⚠ Common mistakes:</strong>
                <ul className="mt-1 space-y-1 text-muted-foreground list-disc list-inside">
                  <li>GPT sending extra text outside JSON (causes parse errors)</li>
                  <li>API key mismatch between Replit secret and GPT Bearer token → 401</li>
                  <li>Missing required fields (title, content, category) → 400</li>
                  <li>Wrong endpoint URL — must use <code>/api/gpt/full-publish</code></li>
                </ul>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
