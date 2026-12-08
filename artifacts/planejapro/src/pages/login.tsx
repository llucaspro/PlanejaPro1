import { useState } from "react";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { BookOpen, Loader2, Mail, Lock, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useAuth } from "@/contexts/auth-context";

export default function Login() {
  const [, navigate] = useLocation();
  const { syncError } = useAuth();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setLoading(true);
    try {
      if (!supabaseConfigured) {
        setErro("Login não configurado: faltam as variáveis do Supabase.");
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
      if (error) {
        if (error.code === "invalid_credentials") setErro("Email ou senha incorretos.");
        else if (error.code === "email_not_confirmed") setErro("Confirme seu email antes de entrar (veja sua caixa de entrada).");
        else if (error.status === 429) setErro("Muitas tentativas. Aguarde alguns minutos.");
        else setErro("Erro ao entrar: " + error.message);
        return;
      }
      navigate("/");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-background flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        <div className="flex items-center justify-center gap-2 mb-8">
          <BookOpen className="h-7 w-7 text-primary" />
          <span className="text-2xl font-bold font-serif text-foreground">PlanejaPro</span>
        </div>

        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-xl">Entrar na conta</CardTitle>
            <CardDescription>Acesse seu copiloto pedagógico</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="seu@email.com"
                    className="pl-9"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="senha">Senha</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="senha"
                    type="password"
                    placeholder="••••••••"
                    className="pl-9"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </div>
              </div>

              {(erro || syncError) && (
                <div className="flex items-start gap-2 text-sm text-destructive bg-destructive/10 px-3 py-2 rounded-md">
                  <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                  <span>{erro || syncError}</span>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Entrando...</> : "Entrar"}
              </Button>
            </form>

            <div className="mt-4 text-center text-sm text-muted-foreground">
              Não tem conta?{" "}
              <button
                onClick={() => navigate("/cadastro")}
                className="text-primary font-medium hover:underline"
              >
                Criar conta grátis
              </button>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}
