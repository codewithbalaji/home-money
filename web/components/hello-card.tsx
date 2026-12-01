import { Card, CardContent, CardHeader } from "@/components/ui/card";

export function HelloCard({ title, body }: { title: string; body: string }) {
  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <h1 className="text-page font-semibold">{title}</h1>
      </CardHeader>
      <CardContent>
        <p className="text-base text-muted-foreground">{body}</p>
      </CardContent>
    </Card>
  );
}
