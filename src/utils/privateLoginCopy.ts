import type { SupportedLanguage } from '../i18n/translations';

export interface PrivateLoginCopy {
  title: string;
  subtitle: string;
  memberPrompt: string;
  signInButton: string;
  signingInButton: string;
  signInAriaLabel: string;
  cloudflareVerifying: string;
  cloudflareSuccess: string;
  cloudflarePrivacy: string;
  cloudflareHelp: string;
  cloudflareHelpBody: string;
  termsPrefix: string;
  privacyLink: string;
  termsSuffix: string;
  privacyTitle: string;
  privacyBody: string;
  privacyClose: string;
  deniedTitle: string;
  deniedDescription: string;
  switchAccountButton: string;
  signOutButton: string;
  languageAriaLabel: string;
}

const LOGIN_COPY: Record<SupportedLanguage, PrivateLoginCopy> = {
  'pt-BR': {
    title: 'ACESSO PRIVADO',
    subtitle: 'Este é um clube privado · Acesso somente por convite',
    memberPrompt: 'Já faz parte do clube?',
    signInButton: 'Entrar',
    signingInButton: 'Entrando...',
    signInAriaLabel: 'Entrar com Google na REFLIX',
    cloudflareVerifying: 'Verificando...',
    cloudflareSuccess: 'Sucesso!',
    cloudflarePrivacy: 'Privacidade',
    cloudflareHelp: 'Ajuda',
    cloudflareHelpBody:
      'A verificação Cloudflare protege o acesso privado da REFLIX contra acessos automatizados sem exigir interação adicional.',
    termsPrefix: 'Ao continuar você concorda com a ',
    privacyLink: 'Política de Privacidade',
    termsSuffix: ' da REFLIX.',
    privacyTitle: 'Privacidade e Acesso REFLIX',
    privacyBody:
      'O REFLIX utiliza autenticação Google privada apenas para verificar se o seu e-mail está na lista de convidados e sincronizar seus perfis e listas de reprodução.',
    privacyClose: 'Fechar',
    deniedTitle: 'ACESSO NEGADO',
    deniedDescription:
      'Esta conta Google não está na lista de convites da REFLIX. Somente o administrador pode liberar o acesso.',
    switchAccountButton: 'Tentar outra conta',
    signOutButton: 'Sair',
    languageAriaLabel: 'Idioma da tela de login',
  },
  'en-US': {
    title: 'PRIVATE GARDEN',
    subtitle: 'This is a Private Club · Access is invite only',
    memberPrompt: 'Already a member of the club?',
    signInButton: 'Sign in',
    signingInButton: 'Signing in...',
    signInAriaLabel: 'Sign in with Google to REFLIX',
    cloudflareVerifying: 'Verifying...',
    cloudflareSuccess: 'Success!',
    cloudflarePrivacy: 'Privacy',
    cloudflareHelp: 'Help',
    cloudflareHelpBody:
      'Cloudflare verification protects REFLIX private access against automated traffic without requiring extra steps.',
    termsPrefix: 'By continuing you agree to the REFLIX ',
    privacyLink: 'Privacy Policy',
    termsSuffix: '.',
    privacyTitle: 'REFLIX Privacy & Access',
    privacyBody:
      'REFLIX uses private Google authentication solely to verify invite-only access and sync your profiles and watchlists.',
    privacyClose: 'Close',
    deniedTitle: 'ACCESS DENIED',
    deniedDescription:
      'This Google account is not on the REFLIX invite list. Only the administrator can grant access.',
    switchAccountButton: 'Try another account',
    signOutButton: 'Sign out',
    languageAriaLabel: 'Login screen language',
  },
  'es-ES': {
    title: 'ACCESO PRIVADO',
    subtitle: 'Este es un club privado · Acceso solo por invitación',
    memberPrompt: '¿Ya eres miembro del club?',
    signInButton: 'Iniciar sesión',
    signingInButton: 'Entrando...',
    signInAriaLabel: 'Iniciar sesión con Google en REFLIX',
    cloudflareVerifying: 'Verificando...',
    cloudflareSuccess: '¡Éxito!',
    cloudflarePrivacy: 'Privacidad',
    cloudflareHelp: 'Ayuda',
    cloudflareHelpBody:
      'La verificación de Cloudflare protege el acceso privado de REFLIX frente a tráfico automatizado.',
    termsPrefix: 'Al continuar aceptas la ',
    privacyLink: 'Política de Privacidad',
    termsSuffix: ' de REFLIX.',
    privacyTitle: 'Privacidad y Acceso REFLIX',
    privacyBody:
      'REFLIX utiliza autenticación privada de Google únicamente para verificar el acceso por invitación y sincronizar tus perfiles y listas.',
    privacyClose: 'Cerrar',
    deniedTitle: 'ACCESO DENEGADO',
    deniedDescription:
      'Esta cuenta de Google no está en la lista de invitados de REFLIX. Solo el administrador puede autorizar el acceso.',
    switchAccountButton: 'Probar otra cuenta',
    signOutButton: 'Salir',
    languageAriaLabel: 'Idioma de la pantalla de inicio',
  },
  'fr-FR': {
    title: 'ACCÈS PRIVÉ',
    subtitle: 'Ceci est un club privé · Accès sur invitation uniquement',
    memberPrompt: 'Déjà membre du club ?',
    signInButton: 'Se connecter',
    signingInButton: 'Connexion...',
    signInAriaLabel: 'Se connecter avec Google à REFLIX',
    cloudflareVerifying: 'Vérification...',
    cloudflareSuccess: 'Succès !',
    cloudflarePrivacy: 'Confidentialité',
    cloudflareHelp: 'Aide',
    cloudflareHelpBody:
      'La vérification Cloudflare protège l’accès privé REFLIX contre les requêtes automatisées.',
    termsPrefix: 'En continuant, vous acceptez la ',
    privacyLink: 'Politique de confidentialité',
    termsSuffix: ' de REFLIX.',
    privacyTitle: 'Confidentialité REFLIX',
    privacyBody:
      'REFLIX utilise l’authentification Google privée uniquement pour vérifier votre invitation et synchroniser vos profils.',
    privacyClose: 'Fermer',
    deniedTitle: 'ACCÈS REFUSÉ',
    deniedDescription:
      'Ce compte Google n’est pas sur la liste des invités REFLIX.',
    switchAccountButton: 'Essayer un autre compte',
    signOutButton: 'Déconnexion',
    languageAriaLabel: 'Langue de connexion',
  },
  'de-DE': {
    title: 'PRIVATER ZUGANG',
    subtitle: 'Dies ist ein privater Club · Zugang nur auf Einladung',
    memberPrompt: 'Bereits Mitglied im Club?',
    signInButton: 'Anmelden',
    signingInButton: 'Anmeldung...',
    signInAriaLabel: 'Mit Google bei REFLIX anmelden',
    cloudflareVerifying: 'Wird überprüft...',
    cloudflareSuccess: 'Erfolgreich!',
    cloudflarePrivacy: 'Datenschutz',
    cloudflareHelp: 'Hilfe',
    cloudflareHelpBody:
      'Die Cloudflare-Prüfung schützt den privaten REFLIX-Zugang automatisch vor Missbrauch.',
    termsPrefix: 'Mit dem Fortfahren stimmst du der REFLIX ',
    privacyLink: 'Datenschutzerklärung',
    termsSuffix: ' zu.',
    privacyTitle: 'REFLIX Datenschutz',
    privacyBody:
      'REFLIX verwendet die private Google-Anmeldung nur zur Überprüfung deiner Einladung und Synchronisierung deiner Profile.',
    privacyClose: 'Schließen',
    deniedTitle: 'ZUGRIFF VERWEIGERT',
    deniedDescription:
      'Dieses Google-Konto steht nicht auf der REFLIX-Einladungsliste.',
    switchAccountButton: 'Anderes Konto wählen',
    signOutButton: 'Abmelden',
    languageAriaLabel: 'Sprache wählen',
  },
  'it-IT': {
    title: 'ACCESSO PRIVATO',
    subtitle: 'Questo è un club privato · Accesso solo su invito',
    memberPrompt: 'Sei già membro del club?',
    signInButton: 'Accedi',
    signingInButton: 'Accesso...',
    signInAriaLabel: 'Accedi con Google a REFLIX',
    cloudflareVerifying: 'Verifica...',
    cloudflareSuccess: 'Riuscito!',
    cloudflarePrivacy: 'Privacy',
    cloudflareHelp: 'Aiuto',
    cloudflareHelpBody:
      'La verifica Cloudflare protegge l’accesso privato di REFLIX dal traffico automatizzato.',
    termsPrefix: 'Continuando accetti la ',
    privacyLink: 'Privacy Policy',
    termsSuffix: ' di REFLIX.',
    privacyTitle: 'Privacy REFLIX',
    privacyBody:
      'REFLIX utilizza l’autenticazione privata Google solo per verificare l’accesso su invito e sincronizzare i tuoi profili.',
    privacyClose: 'Chiudi',
    deniedTitle: 'ACCESSO NEGATO',
    deniedDescription:
      'Questo account Google non è nella lista degli invitati REFLIX.',
    switchAccountButton: 'Prova un altro account',
    signOutButton: 'Esci',
    languageAriaLabel: 'Lingua di accesso',
  },
  'ja-JP': {
    title: 'PRIVATE ACCESS',
    subtitle: 'プライベートクラブ · 招待制アクセスのみ',
    memberPrompt: 'すでにメンバーですか？',
    signInButton: 'サインイン',
    signingInButton: '接続中...',
    signInAriaLabel: 'GoogleでREFLIXにサインイン',
    cloudflareVerifying: '確認中...',
    cloudflareSuccess: '完了しました',
    cloudflarePrivacy: 'プライバシー',
    cloudflareHelp: 'ヘルプ',
    cloudflareHelpBody:
      'Cloudflare認証により、REFLIXの招待制アクセスが自動アクセスから保護されています。',
    termsPrefix: '続行するとREFLIXの',
    privacyLink: 'プライバシーポリシー',
    termsSuffix: 'に同意したことになります。',
    privacyTitle: 'REFLIX プライバシー',
    privacyBody:
      'REFLIXは招待制アクセスの確認とプロフィールの同期のみにGoogle認証を使用します。',
    privacyClose: '閉じる',
    deniedTitle: 'アクセス拒否',
    deniedDescription:
      'このGoogleアカウントはREFLIXの招待リストに登録されていません。',
    switchAccountButton: '別のアカウントを試す',
    signOutButton: 'サインアウト',
    languageAriaLabel: 'ログイン画面の言語',
  },
  'ko-KR': {
    title: 'PRIVATE ACCESS',
    subtitle: '프라이빗 클럽 · 초대 전용 액세스',
    memberPrompt: '이미 클럽 회원이신가요?',
    signInButton: '로그인',
    signingInButton: '연결 중...',
    signInAriaLabel: 'Google로 REFLIX 로그인',
    cloudflareVerifying: '확인 중...',
    cloudflareSuccess: '확인 완료!',
    cloudflarePrivacy: '개인정보',
    cloudflareHelp: '도움말',
    cloudflareHelpBody:
      'Cloudflare 보안 확인으로 REFLIX 비공개 접근이 안전하게 보호됩니다.',
    termsPrefix: '계속 진행하면 REFLIX의 ',
    privacyLink: '개인정보 처리방침',
    termsSuffix: '에 동의하게 됩니다.',
    privacyTitle: 'REFLIX 개인정보 안내',
    privacyBody:
      'REFLIX는 초대 전용 액세스 확인 및 프로필 동기화를 위해서만 Google 인증을 사용합니다.',
    privacyClose: '닫기',
    deniedTitle: '액세스 거부됨',
    deniedDescription:
      '이 Google 계정은 REFLIX 초대 목록에 등록되어 있지 않습니다.',
    switchAccountButton: '다른 계정으로 시도',
    signOutButton: '로그아웃',
    languageAriaLabel: '로그인 화면 언어',
  },
  'ru-RU': {
    title: 'ЗАКРЫТЫЙ КЛУБ',
    subtitle: 'Это закрытый клуб · Доступ только по приглашению',
    memberPrompt: 'Уже участник клуба?',
    signInButton: 'Войти',
    signingInButton: 'Вход...',
    signInAriaLabel: 'Войти через Google в REFLIX',
    cloudflareVerifying: 'Проверка...',
    cloudflareSuccess: 'Успешно!',
    cloudflarePrivacy: 'Конфиденц.',
    cloudflareHelp: 'Помощь',
    cloudflareHelpBody:
      'Проверка Cloudflare автоматически защищает закрытый доступ REFLIX.',
    termsPrefix: 'Продолжая, вы принимаете ',
    privacyLink: 'Политику конфиденциальности',
    termsSuffix: ' REFLIX.',
    privacyTitle: 'Конфиденциальность REFLIX',
    privacyBody:
      'REFLIX использует закрытую авторизацию Google только для проверки приглашения и синхронизации профилей.',
    privacyClose: 'Закрыть',
    deniedTitle: 'ДОСТУП ЗАПРЕЩЕН',
    deniedDescription:
      'Этот аккаунт Google отсутствует в списке приглашённых REFLIX.',
    switchAccountButton: 'Другой аккаунт',
    signOutButton: 'Выйти',
    languageAriaLabel: 'Язык экрана входа',
  },
  'zh-CN': {
    title: '私密访问',
    subtitle: '私密俱乐部 · 仅限受邀用户访问',
    memberPrompt: '已经是俱乐部成员？',
    signInButton: '登录',
    signingInButton: '登录中...',
    signInAriaLabel: '使用 Google 登录 REFLIX',
    cloudflareVerifying: '正在验证...',
    cloudflareSuccess: '验证成功！',
    cloudflarePrivacy: '隐私',
    cloudflareHelp: '帮助',
    cloudflareHelpBody:
      'Cloudflare 安全验证可自动保护 REFLIX 私密访问不被异常流量侵扰。',
    termsPrefix: '继续即表示您同意 REFLIX 的',
    privacyLink: '隐私政策',
    termsSuffix: '。',
    privacyTitle: 'REFLIX 隐私说明',
    privacyBody: 'REFLIX 仅使用 Google 身份验证来核验受邀权限并同步您的个人资料。',
    privacyClose: '关闭',
    deniedTitle: '拒绝访问',
    deniedDescription: '此 Google 账号不在 REFLIX 受邀名单中。',
    switchAccountButton: '切换其他账号',
    signOutButton: '退出',
    languageAriaLabel: '登录界面语言',
  },
};

export function getPrivateLoginCopy(language: SupportedLanguage): PrivateLoginCopy {
  return LOGIN_COPY[language] ?? LOGIN_COPY['pt-BR'];
}
