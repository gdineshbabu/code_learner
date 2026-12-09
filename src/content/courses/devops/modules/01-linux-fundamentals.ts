import type { Lesson, Module } from "@/types/content";

/* -------------------------------------------------------------------------- */
/* Lesson 1: Filesystem hierarchy, users and permissions                       */
/* -------------------------------------------------------------------------- */

const filesystemUsersPermissions: Lesson = {
  slug: "filesystem-users-permissions",
  title: "The Linux Filesystem, Users and Permissions",
  level: "beginner",
  minutes: 35,
  summary: "Navigate the Filesystem Hierarchy Standard, understand users, groups and sudo, and read and set rwx permissions, ownership, umask and special bits.",
  objectives: [
    "Explain what lives in /etc, /var, /usr, /home, /tmp, /proc and /dev",
    "Describe how users and groups are stored and how sudo grants privileges",
    "Read `ls -l` output and convert permissions between symbolic and octal forms",
    "Use chmod, chown and umask correctly, and explain setuid, setgid and the sticky bit",
  ],
  keyConcepts: ["Filesystem Hierarchy Standard", "Everything is a file", "UID and GID", "sudo", "rwx permission bits", "Octal modes", "umask", "setuid / setgid / sticky bit", "Inodes"],

  what: `Linux organises **everything** (configuration, programs, logs, devices, even running processes) as a single tree of files rooted at \`/\`. The layout of that tree is described by the **Filesystem Hierarchy Standard (FHS)**, so \`/etc\` holds configuration and \`/var/log\` holds logs on almost every distribution.

Every file is owned by a **user** and a **group**, and carries **permission bits** that say what the owner, the group and everyone else may do with it: **r**ead, **w**rite and e**x**ecute. Together, users, groups and permissions are Linux's basic access-control model.`,

  why: `Most servers you deploy to, and almost every container image you build, run Linux. Day-to-day operations depend on this model:

- A web server fails with \`Permission denied\` because the service user cannot read a certificate in \`/etc/ssl/private\`.
- An SSH login is refused because \`~/.ssh/authorized_keys\` is group-writable.
- A disk fills up because \`/var/log\` was never rotated, and you need to know where to look.
- A security audit asks why your application runs as \`root\`.

Knowing where things live and who may touch them is the foundation for shell scripting, systemd services, SSH and container security later in this course.`,

  how: `The kernel stores each file's metadata in an **inode**: owner UID, group GID, a 12-bit **mode** (9 permission bits plus 3 special bits), size, timestamps and pointers to data blocks. A directory is just a file mapping names to inode numbers.

When a process tries to open a file, the kernel compares the process's **effective UID and GIDs** with the inode:

1. If the process UID is 0 (**root**), most checks are bypassed.
2. Else if the UID matches the file owner, the **owner** bits apply.
3. Else if one of the process's groups matches the file group, the **group** bits apply.
4. Otherwise the **other** bits apply.

Only *one* class is checked: if you are the owner and the owner bits deny write, group bits that allow it do not help. Users and groups themselves are just numbers; the names come from \`/etc/passwd\` and \`/etc/group\`.`,

  subtopics: [
    {
      title: "The Filesystem Hierarchy Standard",
      body: `| Path | Contents |
|---|---|
| \`/etc\` | System-wide configuration (\`/etc/ssh/sshd_config\`, \`/etc/nginx/\`) |
| \`/var\` | Variable data: logs (\`/var/log\`), caches, spool, \`/var/lib\` (databases, Docker) |
| \`/usr\` | Installed software: \`/usr/bin\`, \`/usr/lib\`, \`/usr/share\`; \`/usr/local\` for locally built software |
| \`/opt\` | Self-contained third-party packages |
| \`/home\`, \`/root\` | User home directories; root's home is separate |
| \`/tmp\` | Temporary files, often cleared on reboot (frequently a RAM-backed tmpfs) |
| \`/proc\`, \`/sys\` | Virtual filesystems exposing kernel and process state |
| \`/dev\` | Device files (\`/dev/sda\`, \`/dev/null\`, \`/dev/urandom\`) |
| \`/boot\` | Kernel and bootloader files |

On modern distributions \`/bin\`, \`/sbin\` and \`/lib\` are symlinks into \`/usr\` (the "usr merge").`,
      code: {
        language: "bash",
        code: `$ ls -ld /bin
lrwxrwxrwx 1 root root 7 Mar  4 10:12 /bin -> usr/bin
$ cat /proc/loadavg
0.42 0.37 0.31 2/512 48213
$ df -h /var
Filesystem      Size  Used Avail Use% Mounted on
/dev/nvme0n1p1   40G   31G  9.0G  78% /`,
      },
    },
    {
      title: "Users, groups and sudo",
      body: `Each account is a line in \`/etc/passwd\` (\`name:x:UID:GID:comment:home:shell\`); password hashes live in \`/etc/shadow\`, readable only by root. Groups are listed in \`/etc/group\`. UID 0 is root; system/service accounts conventionally use UIDs below 1000 and a non-login shell such as \`/usr/sbin/nologin\`.

\`sudo\` lets permitted users run commands as another user (root by default). Rules live in \`/etc/sudoers\` and \`/etc/sudoers.d/\` and must be edited with \`visudo\`, which validates syntax so you cannot lock yourself out. Membership of the \`sudo\` (Debian/Ubuntu) or \`wheel\` (RHEL/Fedora) group usually grants full sudo rights.

> [!TIP]
> Run services as dedicated, unprivileged users (\`useradd --system --no-create-home --shell /usr/sbin/nologin app\`). If the service is compromised, the attacker only gets that user's rights.`,
      code: {
        language: "bash",
        code: `$ id
uid=1000(ada) gid=1000(ada) groups=1000(ada),27(sudo),998(docker)
$ getent passwd www-data
www-data:x:33:33:www-data:/var/www:/usr/sbin/nologin
$ sudo useradd --system --shell /usr/sbin/nologin --home-dir /opt/app app
$ sudo usermod -aG docker ada   # -a appends; without it you REPLACE all groups`,
      },
    },
    {
      title: "Reading permission bits and octal modes",
      body: `\`ls -l\` prints a 10-character mode: the file type (\`-\` file, \`d\` directory, \`l\` symlink) followed by three \`rwx\` triplets for **owner**, **group** and **other**.

Each triplet is a 3-bit number: r = 4, w = 2, x = 1. So \`rwxr-x---\` is 7, 5, 0, written **750**.

On **directories** the bits mean something different: **r** lists names, **w** creates/deletes/renames entries, **x** lets you *enter* the directory and access entries by name. A directory with \`r\` but no \`x\` shows names you cannot open. Deleting a file needs write permission on the **directory**, not on the file.`,
      code: {
        language: "bash",
        code: `$ ls -l deploy.sh config.yml
-rwxr-x--- 1 ada devs 812 Jun  2 09:14 deploy.sh
-rw-r--r-- 1 ada devs 233 Jun  2 09:10 config.yml
$ stat -c '%a %A %U:%G %n' deploy.sh
750 -rwxr-x--- ada:devs deploy.sh`,
      },
    },
    {
      title: "chmod, chown and umask",
      body: `- \`chmod 640 file\` sets the mode absolutely (octal). \`chmod u+x,g-w file\` changes it relatively (symbolic). \`chmod -R\` recurses: careful, because files and directories usually need different modes (use \`find -type d\` / \`-type f\`, or capital \`X\`, which adds execute only to directories and already-executable files).
- \`chown user:group file\` changes owner and group; only root can give a file away to another user.
- **umask** removes bits from the default mode of newly created files (base 666) and directories (base 777). With the common umask \`022\`, new files are \`644\` and new directories \`755\`; with \`027\` they are \`640\` and \`750\`.`,
    },
    {
      title: "Special bits: setuid, setgid and sticky",
      body: `The mode has three extra bits shown in the execute positions:

- **setuid (4000)**, \`s\` in the owner triplet: an executable runs with the *file owner's* UID. \`/usr/bin/passwd\` is setuid root so users can update \`/etc/shadow\`.
- **setgid (2000)**, \`s\` in the group triplet: on executables, runs with the file's group; on a **directory**, new files inherit the directory's group, which is ideal for shared project folders.
- **sticky (1000)**, \`t\` in the other triplet: in a world-writable directory like \`/tmp\` (mode \`1777\`), users can delete only their own files.

An uppercase \`S\` or \`T\` means the special bit is set but the underlying execute bit is not.`,
      code: {
        language: "bash",
        code: `$ ls -ld /tmp /usr/bin/passwd
drwxrwxrwt 18 root root  4096 Jun  2 09:20 /tmp
-rwsr-xr-x  1 root root 68208 Feb  6 12:49 /usr/bin/passwd
$ sudo chmod 2775 /srv/shared && sudo chgrp devs /srv/shared`,
      },
    },
  ],

  syntax: {
    body: "The everyday commands for inspecting and changing ownership and permissions:",
    code: {
      language: "bash",
      code: `ls -l path              # mode, owner, group, size, mtime
stat path               # full inode metadata
chmod 640 file          # absolute (octal): rw-r-----
chmod u+x,go-w file     # relative (symbolic): who (u/g/o/a) op (+ - =) perms (rwx)
chmod -R u=rwX,go=rX dir  # X = execute only for directories / already-executable files
chown app:app file      # owner:group
chgrp devs file         # group only
umask                   # show current mask, e.g. 0022
umask 027               # new files 640, new dirs 750 (this shell only)
id; groups; getent passwd name   # identity lookups
sudo -u app whoami      # run a command as another user`,
    },
  },

  examples: [
    {
      id: "fhs-tour",
      title: "Where to look when a service misbehaves",
      level: "basic",
      language: "bash",
      code: `$ ls /etc/nginx/
conf.d  mime.types  nginx.conf  sites-enabled
$ sudo tail -n 3 /var/log/nginx/error.log
2025/06/02 09:31:07 [crit] 812#812: *41 open() "/srv/www/index.html" failed (13: Permission denied)
$ ls -ld /srv/www /srv/www/index.html
drwx------ 2 ada ada 4096 Jun  2 09:30 /srv/www
-rw-r--r-- 1 ada ada  512 Jun  2 09:30 /srv/www/index.html
$ ps -o user= -C nginx | sort -u
root
www-data`,
      explanation: "Configuration is in `/etc/nginx`, logs in `/var/log/nginx`. Error 13 is `EACCES`. The file itself is world-readable, but the directory `/srv/www` is `700`, so the `www-data` worker cannot *traverse* it (no `x` for other). Fix the directory (`chmod 755 /srv/www`), not the file.",
    },
    {
      id: "umask-math",
      title: "Computing default modes from a umask",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// The kernel computes: mode = requested & ~umask
const FILE_BASE = 0o666; // files are never created executable by default
const DIR_BASE = 0o777;

function defaults(umask) {
  const file = (FILE_BASE & ~umask).toString(8);
  const dir = (DIR_BASE & ~umask).toString(8);
  return "umask " + umask.toString(8).padStart(3, "0") + " -> file " + file + ", dir " + dir;
}

console.log(defaults(0o022));
console.log(defaults(0o027));
console.log(defaults(0o077));`,
      expectedOutput: `umask 022 -> file 644, dir 755
umask 027 -> file 640, dir 750
umask 077 -> file 600, dir 700`,
      explanation: "umask is a bit *mask*, not a subtraction: it clears bits. That is why umask `033` on a file gives `644` (not `633`): the base `666` has no execute bits to clear. Services handling secrets often set `UMask=0077` in their systemd unit so every file they create is private.",
    },
    {
      id: "shared-dir",
      title: "A shared team directory with setgid",
      level: "advanced",
      language: "bash",
      code: `$ sudo groupadd devs
$ sudo usermod -aG devs ada && sudo usermod -aG devs grace
$ sudo mkdir -p /srv/project
$ sudo chown root:devs /srv/project
$ sudo chmod 2775 /srv/project       # setgid + rwxrwxr-x
$ ls -ld /srv/project
drwxrwsr-x 2 root devs 4096 Jun  2 10:02 /srv/project
$ touch /srv/project/notes.md        # as ada (after re-login so the new group applies)
$ ls -l /srv/project/notes.md
-rw-r--r-- 1 ada devs 0 Jun  2 10:03 /srv/project/notes.md`,
      explanation: "Thanks to the setgid bit, the new file belongs to group `devs` instead of ada's primary group. But with umask `022` it is only group-*readable*; for real collaboration set `umask 002` for team members or use default ACLs (`setfacl -d -m g:devs:rwX /srv/project`). Group membership changes take effect only in new login sessions.",
    },
    {
      id: "ssh-perms",
      title: "Real-world: permissions that SSH insists on",
      level: "real-world",
      language: "bash",
      code: `$ ls -la ~/.ssh
drwxrwxr-x 2 ada ada 4096 Jun  2 10:10 .
-rw-rw-r-- 1 ada ada  572 Jun  2 10:10 authorized_keys
$ sudo journalctl -u ssh -n 1 --no-pager
Jun 02 10:11:42 web1 sshd[9312]: Authentication refused: bad ownership or modes for directory /home/ada/.ssh
$ chmod 700 ~/.ssh && chmod 600 ~/.ssh/authorized_keys
$ chmod go-w ~    # the home directory must not be group/world-writable either`,
      explanation: "With `StrictModes yes` (the default), sshd refuses keys if the user's home, `.ssh` or `authorized_keys` can be written by anyone else, because another user could otherwise plant their own key. This is one of the most common reasons key login \"mysteriously\" fails.",
    },
  ],

  internals: `### Inodes and links

A file's **name** is not part of the file: directories map names to inode numbers. A **hard link** is a second name for the same inode (\`ln a b\`); the data is freed only when the link count reaches 0 *and* no process holds it open. That is why deleting a huge log file that a process still writes to does not free disk space until the process restarts (find these with \`lsof +L1\`). A **symlink** is a separate small file containing a path.

### The permission check

On \`open()\`, the kernel walks every path component, requiring **x** on each directory, then checks the final inode against the process's effective UID/GIDs in the order owner → group → other, using only the first class that matches. Root (more precisely, the \`CAP_DAC_OVERRIDE\` capability) skips read/write checks, but still needs at least one execute bit set to run a file.

### Beyond rwx

- **ACLs** (\`getfacl\`/\`setfacl\`) add per-user and per-group entries; a \`+\` after the mode in \`ls -l\` signals them.
- **Capabilities** split root's power into pieces: \`setcap cap_net_bind_service=+ep ./server\` lets a binary bind port 80 without being root.
- **Mandatory access control** (SELinux on RHEL, AppArmor on Ubuntu) can deny access even when the mode allows it. Check \`/var/log/audit/audit.log\` or \`dmesg\` when permissions look right but access still fails.

> [!NOTE]
> \`/proc\` and \`/sys\` are not on disk: reading \`/proc/<pid>/status\` asks the kernel to generate the text on the fly.`,

  mistakes: [
    {
      title: "Fixing a permission problem with chmod 777",
      explanation: "World-writable files let any local user or compromised process modify them; world-writable scripts are a privilege-escalation path. Find the *actual* user the process runs as and grant exactly what it needs.",
      wrong: { language: "bash", code: `sudo chmod -R 777 /var/www/app   # "it works now"` },
      right: { language: "bash", code: `sudo chown -R root:www-data /var/www/app
sudo find /var/www/app -type d -exec chmod 750 {} +
sudo find /var/www/app -type f -exec chmod 640 {} +` },
    },
    {
      title: "Forgetting -a with usermod -G",
      explanation: "`usermod -G docker ada` sets ada's supplementary groups to *only* `docker`, silently removing `sudo` and others. Always use `-aG` to append.",
      wrong: { language: "bash", code: `sudo usermod -G docker ada` },
      right: { language: "bash", code: `sudo usermod -aG docker ada   # then log out and back in` },
    },
    {
      title: "Recursive chmod that makes every file executable",
      explanation: "`chmod -R 755` marks every data file executable. Use `X` (capital) or `find` with `-type` so only directories get the execute bit.",
      wrong: { language: "bash", code: `chmod -R 755 ./site` },
      right: { language: "bash", code: `chmod -R u=rwX,go=rX ./site` },
    },
    {
      title: "Editing /etc/sudoers directly",
      explanation: "A syntax error in sudoers disables sudo entirely, which can lock you out of a server with no root password. `visudo` validates before saving; drop-in files go in `/etc/sudoers.d/` with mode 440.",
    },
  ],

  bestPractices: [
    "Run every service as its own unprivileged system user with a `nologin` shell.",
    "Grant the minimum mode needed: 600/640 for secrets, 644 for public files, 755/750 for directories and executables.",
    "Use groups (and setgid directories or ACLs) for shared access instead of widening `other` permissions.",
    "Manage sudo rules as small files in `/etc/sudoers.d/` edited with `visudo -f`, and prefer specific commands over `ALL`.",
    "When access fails despite correct modes, check every parent directory's `x` bit, then ACLs and SELinux/AppArmor.",
  ],

  interview: [
    {
      question: "What does chmod 2750 on a directory do?",
      answer: "`2` sets setgid: files created inside inherit the directory's group. `750` gives the owner rwx, the group r-x (list and enter), and others nothing. It is a common pattern for a directory shared read-only with a team group.",
      level: "intermediate",
    },
    {
      question: "You delete a 20 GB log file but `df` still shows the disk full. Why?",
      answer: "Deleting removes the directory entry (a link), but the inode and its blocks are freed only when the link count is 0 **and** no process has the file open. The service still holds an open file descriptor. Find it with `lsof +L1`, then restart or signal the service to reopen logs (or truncate with `: > file` instead of deleting in the first place).",
      level: "intermediate",
    },
    {
      question: "Why is /tmp mode 1777?",
      answer: "`777` lets every user create files there; the sticky bit `1000` restricts deletion and renaming so users can only remove their own files (or files in directories they own). Without it, any user could delete or replace other users' temporary files.",
      level: "beginner",
    },
    {
      question: "How does a non-root user change their password if /etc/shadow is only writable by root?",
      answer: "`/usr/bin/passwd` is owned by root and has the setuid bit, so it runs with effective UID 0. The program itself enforces that ordinary users can only change their own entry. This is also why setuid binaries are a high-value attack surface.",
      level: "advanced",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "octal-to-symbolic",
      title: "Convert an octal mode to rwx notation",
      difficulty: "easy",
      language: "javascript",
      prompt: "Write `octalToSymbolic(mode)` that takes a 3-digit octal string such as `\"754\"` and returns the 9-character permission string as shown by `ls -l` (without the file-type character), e.g. `\"rwxr-xr--\"`.",
      requirements: ["Accept a 3-character string of digits 0-7", "Return exactly 9 characters", "Use `-` for missing permissions"],
      input: "octalToSymbolic(\"754\")",
      expectedOutput: "\"rwxr-xr--\"",
      starter: `function octalToSymbolic(mode) {
  // Each digit is one triplet: 4 = r, 2 = w, 1 = x.
  return "";
}
`,
      hints: [
        "Handle each digit independently and concatenate three triplets.",
        "Convert a digit with `Number(ch)`, then test bits with `&`: `d & 4`, `d & 2`, `d & 1`.",
        "`(d & 4 ? \"r\" : \"-\") + (d & 2 ? \"w\" : \"-\") + (d & 1 ? \"x\" : \"-\")`.",
      ],
      tests: [
        { description: "755", call: "octalToSymbolic(\"755\")", expected: "rwxr-xr-x" },
        { description: "644", call: "octalToSymbolic(\"644\")", expected: "rw-r--r--" },
        { description: "600", call: "octalToSymbolic(\"600\")", expected: "rw-------" },
        { description: "000", call: "octalToSymbolic(\"000\")", expected: "---------", hidden: true },
        { description: "751", call: "octalToSymbolic(\"751\")", expected: "rwxr-x--x", hidden: true },
      ],
      solution: `function octalToSymbolic(mode) {
  return mode
    .split("")
    .map((ch) => {
      const d = Number(ch);
      return (d & 4 ? "r" : "-") + (d & 2 ? "w" : "-") + (d & 1 ? "x" : "-");
    })
    .join("");
}`,
      explanation: "Each octal digit is exactly three bits, which is why octal maps so neatly onto permission triplets. Testing each bit with a bitwise AND mirrors what the kernel does with the mode stored in the inode.",
    },
    {
      kind: "code",
      id: "symbolic-to-octal",
      title: "Convert rwx notation (with special bits) to octal",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`symbolicToOctal(perms)\` that takes a 9-character permission string and returns the octal mode as a string.

- Without special bits return 3 digits: \`"rwxr-xr-x"\` → \`"755"\`.
- With special bits return 4 digits. In the owner/group execute position \`s\` means setuid/setgid **and** execute, \`S\` means setuid/setgid **without** execute. In the other execute position \`t\`/\`T\` is the sticky bit with/without execute. Example: \`"rwsr-xr-x"\` → \`"4755"\`, \`"rwxrwxrwt"\` → \`"1777"\`.`,
      requirements: ["Return 3 digits when no special bit is set", "Return 4 digits when setuid (4), setgid (2) or sticky (1) is set", "Treat s/t as execute set, S/T as execute not set"],
      input: "symbolicToOctal(\"rwxr-S---\")",
      expectedOutput: "\"2740\"",
      starter: `function symbolicToOctal(perms) {
  let digits = "";
  // Look at each triplet: perms.slice(0, 3), perms.slice(3, 6), perms.slice(6, 9)
  return digits;
}
`,
      hints: [
        "Loop over the three triplets; triplet `i` is `perms.slice(i * 3, i * 3 + 3)`.",
        "The third character of each triplet decides two things: is execute set (`x`, `s`, `t`) and is a special bit set (`s`, `S`, `t`, `T`).",
        "The special bit for triplet 0, 1, 2 is worth 4, 2, 1. Prefix the sum only if it is non-zero.",
      ],
      tests: [
        { description: "plain 755", call: "symbolicToOctal(\"rwxr-xr-x\")", expected: "755" },
        { description: "plain 640", call: "symbolicToOctal(\"rw-r-----\")", expected: "640" },
        { description: "setuid passwd", call: "symbolicToOctal(\"rwsr-xr-x\")", expected: "4755" },
        { description: "sticky /tmp", call: "symbolicToOctal(\"rwxrwxrwt\")", expected: "1777" },
        { description: "setgid without group execute", call: "symbolicToOctal(\"rwxr-S---\")", expected: "2740", hidden: true },
        { description: "all special bits", call: "symbolicToOctal(\"rwsrwsrwt\")", expected: "7777", hidden: true },
      ],
      solution: `function symbolicToOctal(perms) {
  const specialValues = [4, 2, 1]; // setuid, setgid, sticky
  let special = 0;
  let digits = "";
  for (let i = 0; i < 3; i++) {
    const [r, w, x] = perms.slice(i * 3, i * 3 + 3);
    let d = 0;
    if (r === "r") d += 4;
    if (w === "w") d += 2;
    if (x === "x" || x === "s" || x === "t") d += 1;
    if ("sStT".includes(x)) special += specialValues[i];
    digits += d;
  }
  return special ? String(special) + digits : digits;
}`,
      explanation: "The 12-bit mode is four octal digits: special bits, owner, group, other. `ls` has no spare column for the special bits, so it overloads the execute column and uses case to tell you whether the underlying execute bit is set. `chmod` accepts both 3- and 4-digit forms.",
    },
    {
      kind: "self-check",
      id: "deploy-user-setup",
      title: "Set up a locked-down service account",
      difficulty: "medium",
      language: "bash",
      prompt: "Write the commands to: create a system user `billing` with no login shell and home `/opt/billing`; create `/opt/billing` owned by `billing`; create `/etc/billing/secrets.env` readable only by `billing`; and allow user `ada` to restart only the `billing` service via sudo.",
      requirements: ["Use a system account with a nologin shell", "Secrets must not be readable by group or other", "The sudo rule must be limited to one command"],
      hints: [
        "`useradd --system` plus `--shell` and `--home-dir`.",
        "Use `install -o ... -g ... -m ...` to create files with the right owner and mode in one step.",
        "A sudoers drop-in line looks like `user ALL=(root) NOPASSWD: /usr/bin/systemctl restart name`.",
      ],
      checklist: [
        "`useradd --system --shell /usr/sbin/nologin --home-dir /opt/billing billing` (or equivalent)",
        "`/opt/billing` is owned by `billing:billing` with mode 750 or stricter",
        "`/etc/billing/secrets.env` is owned by `billing` with mode 600 (or 640 with a dedicated group)",
        "The sudo rule lives in `/etc/sudoers.d/` and was edited with `visudo -f`",
        "The sudo rule names the full path `/usr/bin/systemctl restart billing` rather than `ALL`",
      ],
      solution: `sudo useradd --system --shell /usr/sbin/nologin --home-dir /opt/billing billing
sudo install -d -o billing -g billing -m 750 /opt/billing
sudo install -d -o root -g billing -m 750 /etc/billing
sudo install -o billing -g billing -m 600 /dev/null /etc/billing/secrets.env
sudo visudo -f /etc/sudoers.d/billing
# contents:
# ada ALL=(root) NOPASSWD: /usr/bin/systemctl restart billing`,
      explanation: "`install` creates the file or directory with owner and mode atomically, avoiding a window where a secret exists with default permissions. Restricting the sudo rule to one exact command follows least privilege; `ALL` would let ada become root.",
    },
  ],

  quiz: [
    {
      id: "q-perm-class",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "File `report.txt` is `----rw----` and owned by `ada:devs`. Ada is in group `devs`. Can Ada read it?",
      options: ["Yes, through the group bits", "No: she is the owner, so only the owner bits (---) apply", "Yes, owners can always read their files", "Only with sudo"],
      answer: 1,
      optionNotes: ["The kernel uses the first matching class only; owner matches first.", null, "Owners can *change* the mode with chmod, but the current mode still denies reading.", "Root could read it, but that is not the question."],
      explanation: "The kernel checks owner, then group, then other, and uses the **first** class that matches. Ada matches as owner, so `---` applies and access is denied, even though the group bits would allow it.",
    },
    {
      id: "q-octal",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "What is `rw-r-----` in octal? (3 digits)",
      accepted: ["640", "0640"],
      explanation: "rw- = 4+2 = 6, r-- = 4, --- = 0, so 640.",
    },
    {
      id: "q-dir-x",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "What does the execute bit mean on a directory?",
      options: ["You can run scripts inside it", "You can list the names in it", "You can enter it and access entries by name", "You can delete it"],
      answer: 2,
      explanation: "On directories, `x` means search/traverse permission. Listing needs `r`; creating and deleting entries needs `w` (plus `x`).",
    },
    {
      id: "q-umask",
      format: "single",
      category: "output",
      difficulty: "medium",
      prompt: "With `umask 027`, what mode does `mkdir logs` create?",
      options: ["750", "640", "027", "777"],
      answer: 0,
      explanation: "Directories start from 777; clearing the umask bits 027 leaves 750. Files would start at 666 and become 640.",
    },
    {
      id: "q-locations",
      format: "multiple",
      category: "concept",
      difficulty: "easy",
      prompt: "Which pairings are correct? (Select all that apply)",
      options: ["/etc: configuration", "/var/log: log files", "/proc: kernel/process information generated on the fly", "/usr/bin: per-user home directories"],
      answers: [0, 1, 2],
      explanation: "`/usr/bin` holds installed executables; home directories live under `/home`.",
    },
    {
      id: "q-sticky",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "The sticky bit on /tmp prevents users from deleting files owned by other users.",
      answer: true,
      explanation: "In a sticky directory only the file owner, the directory owner or root may delete or rename an entry.",
    },
  ],

  recap: [
    "The FHS puts config in /etc, variable data and logs in /var, software in /usr, and kernel views in /proc and /sys.",
    "Users and groups are numbers (UID/GID) mapped to names in /etc/passwd and /etc/group; sudo rules live in /etc/sudoers.d.",
    "Permissions are rwx for owner, group and other; r=4, w=2, x=1; only the first matching class is checked.",
    "On directories x means traverse and w means create/delete entries.",
    "umask clears bits from 666 (files) and 777 (directories).",
    "setuid/setgid/sticky are 4000/2000/1000; setgid directories make new files inherit the group.",
  ],

  flashcards: [
    { id: "fc-octal", kind: "syntax", front: "Octal value of r, w, x?", back: "r = 4, w = 2, x = 1. `rwxr-x---` = 750." },
    { id: "fc-umask", kind: "concept", front: "umask 022: default file and directory modes?", back: "Files 644 (666 & ~022), directories 755 (777 & ~022)." },
    { id: "fc-setgid", kind: "definition", front: "Effect of setgid on a directory?", back: "New files and subdirectories inherit the directory's group." },
    { id: "fc-usermod", kind: "mistake", front: "Why `usermod -aG` and not `-G`?", back: "`-G` replaces all supplementary groups; `-a` appends." },
    { id: "fc-deleted", kind: "interview", front: "Disk still full after deleting a log?", back: "A process holds it open; blocks are freed when the last fd closes. `lsof +L1` finds it." },
  ],

  references: [
    { label: "Filesystem Hierarchy Standard 3.0", url: "https://refspecs.linuxfoundation.org/FHS_3.0/fhs/index.html" },
    { label: "man 1 chmod", url: "https://man7.org/linux/man-pages/man1/chmod.1.html" },
    { label: "man 7 inode", url: "https://man7.org/linux/man-pages/man7/inode.7.html" },
    { label: "man 5 sudoers", url: "https://www.sudo.ws/docs/man/sudoers.man/" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Lesson 2: Processes, signals, systemd and package management                */
/* -------------------------------------------------------------------------- */

const processesSystemdPackages: Lesson = {
  slug: "processes-signals-systemd-packages",
  title: "Processes, Signals, systemd and Package Management",
  level: "intermediate",
  minutes: 40,
  summary: "Understand the process lifecycle, signals and graceful shutdown, manage long-running services with systemd and journald, and install software with apt and dnf.",
  objectives: [
    "Describe fork/exec, PIDs, parent processes, zombies and orphans",
    "Choose the right signal (SIGTERM, SIGKILL, SIGHUP, SIGINT) and handle it gracefully",
    "Write and operate a systemd service unit and read its logs with journalctl",
    "Install, upgrade, pin and inspect packages with apt and dnf",
  ],
  keyConcepts: ["Process and PID", "fork and exec", "Zombie and orphan processes", "Signals", "Graceful shutdown", "systemd units", "journald", "Package managers and repositories"],

  what: `A **process** is a running instance of a program: its memory, open files, environment and one or more threads, identified by a **PID**. Processes form a tree: every process except PID 1 has a parent.

**Signals** are small asynchronous notifications the kernel delivers to processes, such as "please terminate" (SIGTERM) or "you are killed" (SIGKILL).

**systemd** is the init system (PID 1) on nearly all modern distributions. It starts services at boot, restarts them when they crash, and collects their logs in the **journal**.

**Package managers** (\`apt\` on Debian/Ubuntu, \`dnf\` on RHEL/Fedora) install software and its dependencies from signed repositories.`,

  why: `Running software in production means keeping processes alive and stopping them cleanly:

- A deploy must stop the old version **gracefully** so in-flight requests finish, which requires handling SIGTERM.
- A crashed service must restart automatically, at boot and after failures; that is systemd's job (and Kubernetes copies the same ideas).
- When a box is slow, you need \`ps\`, \`top\` and load averages to find the culprit.
- Security patches arrive as package updates; knowing how to apply and pin them is basic hygiene.

Containers make this even more relevant: your app often runs as **PID 1** inside the container and must handle signals itself.`,

  how: `New processes are created in two steps. \`fork()\` clones the calling process (the child gets a new PID and a copy of the parent's memory, shared copy-on-write). The child then calls \`exec()\` to replace its program image with a new binary. A shell running \`ls\` forks itself, and the child execs \`/usr/bin/ls\`.

When a process exits, it becomes a **zombie** until its parent reads its exit status with \`wait()\`. If the parent dies first, the child is **re-parented** to PID 1 (or a designated subreaper), which reaps it.

Signals are delivered by the kernel. For most signals a process can install a **handler**, ignore it, or accept the default action (usually terminate). **SIGKILL** and **SIGSTOP** cannot be caught or ignored.

systemd reads **unit files**, builds a dependency graph, and starts units in parallel. Each service runs in its own **cgroup**, so systemd can track every child process, enforce resource limits, and kill the whole group on stop.`,

  subtopics: [
    {
      title: "Inspecting processes",
      body: `\`ps\` takes a snapshot; \`top\`/\`htop\` update live. The **STAT** column tells you the state: \`R\` running, \`S\` interruptible sleep (waiting for an event), \`D\` uninterruptible sleep (usually disk or NFS I/O), \`T\` stopped, \`Z\` zombie.

The **load average** (from \`uptime\` or \`/proc/loadavg\`) is the average number of tasks that are runnable *or* in \`D\` state over 1, 5 and 15 minutes. Compare it to the CPU count: a load of 8 on an 8-core machine is fully busy; on a 2-core machine it is overloaded (or stuck on I/O).`,
      code: {
        language: "bash",
        code: `$ ps -eo pid,ppid,user,stat,%cpu,%mem,comm --sort=-%cpu | head -4
    PID    PPID USER     STAT %CPU %MEM COMMAND
   2231       1 app      Ssl  92.4 12.1 node
    812     801 www-data S     1.2  0.4 nginx
   9105    2231 app      Z     0.0  0.0 convert <defunct>
$ nproc; uptime
4
 10:42:01 up 12 days,  3:11,  1 user,  load average: 3.92, 3.10, 2.45`,
      },
    },
    {
      title: "Signals and graceful shutdown",
      body: `| Signal | Number | Default | Typical use |
|---|---|---|---|
| SIGTERM | 15 | terminate | Polite shutdown request (default for \`kill\`, \`systemctl stop\`, \`docker stop\`) |
| SIGINT | 2 | terminate | Ctrl+C in a terminal |
| SIGHUP | 1 | terminate | Terminal closed; many daemons treat it as "reload config" |
| SIGKILL | 9 | terminate | Cannot be caught; last resort |
| SIGSTOP / SIGCONT | 19 / 18 | stop / continue | Pause and resume (Ctrl+Z sends SIGTSTP) |
| SIGCHLD | 17 | ignore | Child exited; parent should \`wait()\` |

A graceful shutdown handler stops accepting new work, finishes in-flight requests, flushes buffers and closes connections, then exits. Supervisors send SIGTERM, wait a timeout (systemd \`TimeoutStopSec\`, 90 s by default; Docker 10 s), and then send SIGKILL.`,
      code: {
        language: "javascript",
        code: `// Node.js graceful shutdown (not runnable in the browser sandbox)
const server = app.listen(3000);
process.on("SIGTERM", () => {
  console.log("SIGTERM received, draining connections");
  server.close(() => {          // stop accepting, wait for open requests
    db.end().then(() => process.exit(0));
  });
  setTimeout(() => process.exit(1), 25_000).unref(); // hard deadline
});`,
      },
    },
    {
      title: "systemd units and systemctl",
      body: `A **service unit** in \`/etc/systemd/system/<name>.service\` describes how to run a daemon. Key directives:

- \`[Unit]\`: \`Description\`, ordering with \`After=\` and dependencies with \`Wants=\`/\`Requires=\`.
- \`[Service]\`: \`ExecStart\` (absolute path), \`User\`, \`WorkingDirectory\`, \`Environment\`/\`EnvironmentFile\`, \`Restart=on-failure\`, \`Type\` (\`simple\`, \`exec\`, \`notify\`, \`forking\`, \`oneshot\`).
- \`[Install]\`: \`WantedBy=multi-user.target\` so \`systemctl enable\` starts it at boot.

After editing a unit, run \`systemctl daemon-reload\`. Use \`systemctl edit name\` to create a drop-in override instead of editing vendor files in \`/usr/lib/systemd/system\`. Timers (\`.timer\` units) are the systemd replacement for cron.`,
      code: {
        language: "bash",
        code: `$ sudo systemctl enable --now billing      # start now and at boot
$ systemctl status billing
● billing.service - Billing API
     Loaded: loaded (/etc/systemd/system/billing.service; enabled; preset: enabled)
     Active: active (running) since Mon 2025-06-02 10:51:12 UTC; 4s ago
   Main PID: 41022 (node)
      Tasks: 11 (limit: 4557)
     Memory: 48.2M
     CGroup: /system.slice/billing.service
             └─41022 /usr/bin/node /opt/billing/server.js
$ journalctl -u billing -f --since "10 min ago"`,
      },
    },
    {
      title: "Package management with apt and dnf",
      body: `Packages are archives (\`.deb\`, \`.rpm\`) with metadata: version, dependencies, maintainer scripts. Repositories publish **signed** indexes; the package manager verifies signatures with trusted keys before installing.

| Task | Debian/Ubuntu | RHEL/Fedora |
|---|---|---|
| Refresh index | \`apt update\` | \`dnf makecache\` (automatic) |
| Install | \`apt install nginx\` | \`dnf install nginx\` |
| Upgrade all | \`apt upgrade\` | \`dnf upgrade\` |
| Search / info | \`apt search\`, \`apt show\` | \`dnf search\`, \`dnf info\` |
| Which package owns a file | \`dpkg -S /usr/bin/curl\` | \`rpm -qf /usr/bin/curl\` |
| Hold a version | \`apt-mark hold pkg\` | \`dnf versionlock add pkg\` |

In scripts and Dockerfiles use \`apt-get\` (stable CLI) with \`-y\` and \`DEBIAN_FRONTEND=noninteractive\`.`,
    },
  ],

  syntax: {
    body: "Core commands for processes, signals, services and logs:",
    code: {
      language: "bash",
      code: `ps aux | ps -ef | ps -eo pid,ppid,stat,comm   # snapshots
pstree -p                       # process tree with PIDs
top / htop                      # live view
pgrep -a nginx                  # find PIDs by name
kill PID                        # SIGTERM (15)
kill -HUP PID                   # reload config for many daemons
kill -9 PID                     # SIGKILL: last resort
systemctl start|stop|restart|reload|status NAME
systemctl enable --now NAME     # start + start at boot
systemctl list-units --failed
systemctl daemon-reload         # after editing unit files
journalctl -u NAME -f           # follow a service's logs
journalctl -p err -b            # errors since last boot`,
    },
  },

  examples: [
    {
      id: "fork-exec",
      title: "Watching fork and exec from the shell",
      level: "basic",
      language: "bash",
      code: `$ echo "shell PID: $$"
shell PID: 3120
$ bash -c 'echo "child PID: $$, parent: $PPID"'
child PID: 3187, parent: 3120
$ sleep 300 &
[1] 3190
$ ps -o pid,ppid,stat,comm -p 3190
    PID    PPID STAT COMMAND
   3190    3120 S    sleep`,
      explanation: "The shell forks a child for every external command and the child execs the program. `$$` is the current shell's PID and `$PPID` its parent. `sleep` is in state `S` (sleeping), waiting on a timer, and consumes no CPU.",
    },
    {
      id: "signal-sim",
      title: "Simulating SIGTERM → grace period → SIGKILL",
      level: "intermediate",
      language: "javascript",
      runnable: true,
      code: `// A tiny model of what systemd/Docker do when stopping a process.
function stopProcess(proc, graceSeconds) {
  const log = ["send SIGTERM to " + proc.name];
  if (proc.handlesTerm && proc.shutdownSeconds <= graceSeconds) {
    log.push(proc.name + " drained in " + proc.shutdownSeconds + "s, exit code 0");
  } else {
    log.push("no exit after " + graceSeconds + "s, send SIGKILL");
    log.push(proc.name + " killed, exit code 137 (128 + 9)");
  }
  return log.join("\\n");
}

console.log(stopProcess({ name: "api", handlesTerm: true, shutdownSeconds: 3 }, 10));
console.log("--");
console.log(stopProcess({ name: "worker", handlesTerm: false, shutdownSeconds: 0 }, 10));`,
      expectedOutput: `send SIGTERM to api
api drained in 3s, exit code 0
--
send SIGTERM to worker
no exit after 10s, send SIGKILL
worker killed, exit code 137 (128 + 9)`,
      explanation: "Shells and container runtimes report death-by-signal as exit status `128 + signal number`, so 137 means SIGKILL and 143 means SIGTERM. A process that ignores SIGTERM always waits out the full grace period, slowing every deploy, and then loses in-flight work.",
    },
    {
      id: "unit-file",
      title: "A production-ready service unit",
      level: "advanced",
      language: "text",
      code: `# /etc/systemd/system/billing.service
[Unit]
Description=Billing API
After=network-online.target
Wants=network-online.target

[Service]
Type=exec
User=billing
Group=billing
WorkingDirectory=/opt/billing
EnvironmentFile=/etc/billing/secrets.env
ExecStart=/usr/bin/node /opt/billing/server.js
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure
RestartSec=5s
TimeoutStopSec=30s
# Hardening
NoNewPrivileges=yes
ProtectSystem=strict
ReadWritePaths=/var/lib/billing
PrivateTmp=yes
UMask=0077

[Install]
WantedBy=multi-user.target`,
      explanation: "`Restart=on-failure` restarts on non-zero exits and crashes but not on a clean `systemctl stop`. `Type=exec` reports failure if the binary cannot be executed. The hardening directives make `/usr` and `/etc` read-only for the service, give it a private `/tmp` and prevent privilege escalation via setuid binaries. `systemd-analyze security billing` scores how locked down a unit is.",
    },
    {
      id: "journal-incident",
      title: "Real-world: investigating a crash loop",
      level: "real-world",
      language: "bash",
      code: `$ systemctl status billing --no-pager | head -4
● billing.service - Billing API
     Active: activating (auto-restart) (Result: exit-code) since Mon 2025-06-02 11:02:40 UTC; 2s ago
    Process: 41877 ExecStart=/usr/bin/node /opt/billing/server.js (code=exited, status=1/FAILURE)
$ journalctl -u billing -n 5 --no-pager -o cat
Error: EACCES: permission denied, open '/etc/billing/secrets.env'
billing.service: Main process exited, code=exited, status=1/FAILURE
billing.service: Failed with result 'exit-code'.
billing.service: Scheduled restart job, restart counter is at 7.
$ ls -l /etc/billing/secrets.env
-rw------- 1 root root 211 Jun  2 11:00 /etc/billing/secrets.env
$ sudo chown billing:billing /etc/billing/secrets.env && sudo systemctl restart billing`,
      explanation: "The restart counter shows a crash loop; the journal shows the actual error. A config-management run recreated the secrets file as `root`, so the service user could no longer read it. Note that `EnvironmentFile=` itself is read by systemd (as root), so this error came from the application reading the file again.",
    },
  ],

  internals: `### PID 1 and process reaping

The kernel starts PID 1 (systemd) after boot. PID 1 is special: it adopts orphaned processes and must reap them, and the kernel does **not** apply default signal actions to it, so a PID 1 without a SIGTERM handler simply ignores SIGTERM. That is why a Node.js app running as PID 1 in a container may take the full 10-second Docker timeout to stop, and why tools like \`tini\` (\`docker run --init\`) exist.

### Zombies

A zombie has already exited and holds no memory, only a process-table slot with its exit status. You cannot kill a zombie; you fix (or kill) its **parent**, which then lets PID 1 reap it. Thousands of zombies indicate a parent that never calls \`wait()\`.

### cgroups and the journal

systemd places each service in a **control group**. cgroups track every descendant process (so double-forking daemons cannot escape) and enforce limits such as \`MemoryMax=\` and \`CPUQuota=\`. Standard output and error of services go to **journald**, which stores structured, indexed binary logs in \`/var/log/journal\` (or \`/run/log/journal\` if not persistent) with fields like \`_PID\`, \`_SYSTEMD_UNIT\` and \`PRIORITY\`.

### How package managers resolve dependencies

\`apt\` and \`dnf\` download repository metadata, build a dependency graph, and run a solver (dnf uses libsolv, a SAT solver) to find a consistent set of package versions. Installation runs pre/post maintainer scripts, which is how packages create users or enable services.`,

  mistakes: [
    {
      title: "Reaching for kill -9 first",
      explanation: "SIGKILL gives the process no chance to flush data, release locks or finish requests, which can corrupt files or leave stale lock files. Send SIGTERM, wait, and escalate only if needed.",
      wrong: { language: "bash", code: `kill -9 $(pgrep -f server.js)` },
      right: { language: "bash", code: `systemctl stop billing          # SIGTERM, then SIGKILL after TimeoutStopSec
# or by hand:
kill -TERM 41022; sleep 10; kill -0 41022 2>/dev/null && kill -KILL 41022` },
    },
    {
      title: "Running services with nohup or screen",
      explanation: "`nohup node server.js &` survives logout but not crashes or reboots, has no log management and no resource limits. Use a systemd unit (or a container orchestrator).",
    },
    {
      title: "Editing vendor unit files in /usr/lib/systemd",
      explanation: "Package upgrades overwrite them. Create a drop-in override with `systemctl edit nginx`, which writes `/etc/systemd/system/nginx.service.d/override.conf`.",
      wrong: { language: "bash", code: `sudo vim /usr/lib/systemd/system/nginx.service` },
      right: { language: "bash", code: `sudo systemctl edit nginx
# opens an editor for the drop-in; add:
# [Service]
# LimitNOFILE=65536` },
    },
    {
      title: "Forgetting daemon-reload",
      explanation: "systemd caches unit files. After editing one by hand, `systemctl restart` still uses the old definition (systemctl prints a warning) until you run `systemctl daemon-reload`.",
    },
  ],

  bestPractices: [
    "Handle SIGTERM in every long-running service: stop accepting work, drain, then exit within the supervisor's timeout.",
    "Run services under systemd with `Restart=on-failure`, a dedicated `User=`, and hardening options such as `ProtectSystem=strict` and `NoNewPrivileges=yes`.",
    "Log to stdout/stderr and let journald (or the container runtime) collect logs, instead of writing ad-hoc log files.",
    "Apply security updates regularly (`unattended-upgrades` or `dnf-automatic`) and pin only what you must.",
    "Use `apt-get`/`dnf -y` with explicit versions in automation so builds are reproducible.",
  ],

  interview: [
    {
      question: "What is the difference between SIGTERM and SIGKILL?",
      answer: "SIGTERM (15) is a request: the process can catch it, clean up and exit. SIGKILL (9) is handled by the kernel, cannot be caught or ignored, and kills immediately with no cleanup. Supervisors send SIGTERM first and SIGKILL only after a grace period.",
      level: "beginner",
    },
    {
      question: "What is a zombie process and how do you get rid of it?",
      answer: "A process that has exited but whose parent has not yet called `wait()` to collect its status. It uses only a process-table entry. You cannot kill it directly; fix or restart the parent so it reaps children, or kill the parent so the zombie is re-parented to PID 1, which reaps it.",
      level: "intermediate",
    },
    {
      question: "Why might a containerised app take 10 seconds to stop?",
      answer: "It runs as PID 1, and the kernel ignores signals for PID 1 that have no explicit handler. SIGTERM from `docker stop` is ignored, Docker waits its 10-second timeout, then sends SIGKILL. Fix it by handling SIGTERM in the app, using an init such as `tini` (`--init`), and using the exec form of CMD so the shell is not PID 1.",
      level: "advanced",
    },
    {
      question: "What does a load average of 6 mean on a 4-core machine?",
      answer: "On average 6 tasks were runnable or in uninterruptible (usually I/O) sleep, more than the 4 cores can serve, so work is queuing. Check whether it is CPU (high `us`/`sy` in top) or I/O wait (`wa`, many `D` state processes).",
      level: "intermediate",
    },
  ],

  exercises: [
    {
      kind: "code",
      id: "zombie-parents",
      title: "Find the parents responsible for zombies",
      difficulty: "medium",
      language: "javascript",
      prompt: `Write \`zombieParents(psOutput)\` that parses the output of \`ps -eo pid,ppid,stat,comm\` (a header line followed by rows separated by one or more spaces) and returns the **sorted, unique PPIDs** (as numbers) of all processes whose STAT starts with \`Z\`. These are the processes you must fix or restart, since zombies themselves cannot be killed.`,
      requirements: ["Skip the header line", "Columns may be separated by multiple spaces and lines may have leading spaces", "Return unique parent PIDs sorted ascending"],
      input: `zombieParents("  PID  PPID STAT COMMAND\\n  10     1 Ss   sshd\\n  52    40 Z    convert\\n  53    40 Z    convert")`,
      expectedOutput: "[ 40 ]",
      starter: `function zombieParents(psOutput) {
  const lines = psOutput.split("\\n");
  const parents = [];
  return parents;
}
`,
      hints: [
        "Use `.slice(1)` to drop the header and filter out empty lines.",
        "Split each row on spaces and remove empty strings: `line.split(\" \").filter(Boolean)`.",
        "Collect PPIDs in a `Set`, then `[...set].sort((a, b) => a - b)`.",
      ],
      tests: [
        { description: "one zombie parent", call: "zombieParents(\"  PID  PPID STAT COMMAND\\n  10     1 Ss   sshd\\n  52    40 Z    convert\\n  53    40 Z    convert\")", expected: [40] },
        { description: "no zombies", call: "zombieParents(\"PID PPID STAT COMMAND\\n1 0 Ss systemd\\n200 1 S nginx\")", expected: [] },
        { description: "multiple parents sorted", call: "zombieParents(\"PID PPID STAT COMMAND\\n900 812 Z+ sh\\n77 9 Ss cron\\n400 33 Zs worker\")", expected: [33, 812] },
        { description: "ignores trailing blank line", call: "zombieParents(\"PID PPID STAT COMMAND\\n5 2 Z a\\n\")", expected: [2], hidden: true },
      ],
      solution: `function zombieParents(psOutput) {
  const parents = new Set();
  for (const line of psOutput.split("\\n").slice(1)) {
    const cols = line.split(" ").filter(Boolean);
    if (cols.length < 4) continue;
    const [, ppid, stat] = cols;
    if (stat.startsWith("Z")) parents.add(Number(ppid));
  }
  return [...parents].sort((a, b) => a - b);
}`,
      explanation: "STAT can carry modifiers (`Z+`, `Zs`), so check the first letter. Deduplicating parents matters: one buggy parent may leave hundreds of zombies, but there is only one process to fix. Numeric sort needs a comparator, since the default sort compares strings.",
    },
    {
      kind: "code",
      id: "exit-status",
      title: "Decode a process exit status",
      difficulty: "easy",
      language: "javascript",
      prompt: "Shells report a process killed by signal N as exit status `128 + N`. Write `describeExit(code)` that returns `\"success\"` for 0, `\"killed by SIGKILL\"`/`\"killed by SIGTERM\"`/`\"killed by SIGINT\"`/`\"killed by SIGHUP\"` for 137/143/130/129, `\"killed by signal N\"` for other codes above 128, and `\"error N\"` for other non-zero codes.",
      requirements: ["0 → success", "Known signals map to their names", "Other codes > 128 → `killed by signal N`", "Anything else → `error N`"],
      input: "describeExit(137)",
      expectedOutput: "\"killed by SIGKILL\"",
      starter: `function describeExit(code) {
  return "error " + code;
}
`,
      hints: ["Handle 0 first.", "For codes above 128 compute `code - 128` and look it up in an object `{ 1: \"SIGHUP\", 2: \"SIGINT\", 9: \"SIGKILL\", 15: \"SIGTERM\" }`."],
      tests: [
        { description: "0 is success", call: "describeExit(0)", expected: "success" },
        { description: "137 is SIGKILL", call: "describeExit(137)", expected: "killed by SIGKILL" },
        { description: "143 is SIGTERM", call: "describeExit(143)", expected: "killed by SIGTERM" },
        { description: "1 is an error", call: "describeExit(1)", expected: "error 1" },
        { description: "130 is SIGINT", call: "describeExit(130)", expected: "killed by SIGINT", hidden: true },
        { description: "139 is signal 11", call: "describeExit(139)", expected: "killed by signal 11", hidden: true },
      ],
      solution: `function describeExit(code) {
  if (code === 0) return "success";
  const names = { 1: "SIGHUP", 2: "SIGINT", 9: "SIGKILL", 15: "SIGTERM" };
  if (code > 128) {
    const sig = code - 128;
    return "killed by " + (names[sig] ?? "signal " + sig);
  }
  return "error " + code;
}`,
      explanation: "This convention lets you diagnose container and CI failures from the exit code alone: 137 usually means the OOM killer or a SIGKILL after a stop timeout, 143 a normal SIGTERM shutdown, 139 a segmentation fault (SIGSEGV = 11).",
    },
    {
      kind: "self-check",
      id: "write-timer-unit",
      title: "Replace a cron job with a systemd timer",
      difficulty: "hard",
      language: "text",
      prompt: "A cron entry runs `/opt/billing/bin/cleanup` every night at 02:30 as user `billing`. Write the `billing-cleanup.service` and `billing-cleanup.timer` units that replace it, and the commands to activate the timer.",
      requirements: ["A oneshot service that runs as `billing`", "A timer that fires daily at 02:30 and catches up after downtime", "Commands to enable and verify the timer"],
      hints: ["Timer units use `OnCalendar=`.", "`Persistent=true` runs a missed job after boot.", "Enable the *timer*, not the service: `systemctl enable --now name.timer`."],
      checklist: [
        "Service has `Type=oneshot`, `User=billing` and an absolute `ExecStart`",
        "Timer has `OnCalendar=*-*-* 02:30:00` (or `02:30`)",
        "Timer has `Persistent=true`",
        "Timer `[Install]` section has `WantedBy=timers.target`",
        "Activation uses `daemon-reload`, `enable --now billing-cleanup.timer`, and `systemctl list-timers` to verify",
      ],
      solution: `# /etc/systemd/system/billing-cleanup.service
[Unit]
Description=Nightly billing cleanup

[Service]
Type=oneshot
User=billing
ExecStart=/opt/billing/bin/cleanup

# /etc/systemd/system/billing-cleanup.timer
[Unit]
Description=Run billing cleanup nightly

[Timer]
OnCalendar=*-*-* 02:30:00
Persistent=true
RandomizedDelaySec=5m

[Install]
WantedBy=timers.target

# activate
sudo systemctl daemon-reload
sudo systemctl enable --now billing-cleanup.timer
systemctl list-timers billing-cleanup.timer
journalctl -u billing-cleanup.service`,
      explanation: "Compared with cron, the timer gives you journald logs per run, a visible last/next run in `list-timers`, catch-up after downtime via `Persistent=true`, and the same sandboxing options as any service. `RandomizedDelaySec` avoids every server in a fleet hitting a shared resource at the same second.",
    },
  ],

  quiz: [
    {
      id: "q-uncatchable",
      format: "multiple",
      category: "concept",
      difficulty: "medium",
      prompt: "Which signals cannot be caught or ignored? (Select all that apply)",
      options: ["SIGKILL", "SIGTERM", "SIGSTOP", "SIGHUP"],
      answers: [0, 2],
      explanation: "SIGKILL and SIGSTOP are always handled by the kernel. SIGTERM and SIGHUP can have handlers.",
    },
    {
      id: "q-exit-137",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "A container exits with status 137. What is the most likely cause?",
      options: ["A syntax error in the app", "The process was killed with SIGKILL (e.g. OOM killer or stop timeout)", "The app called process.exit(137) on success", "A network timeout"],
      answer: 1,
      explanation: "137 = 128 + 9. SIGKILL comes from the OOM killer or from a supervisor after the SIGTERM grace period expired.",
    },
    {
      id: "q-restart",
      format: "single",
      category: "completion",
      difficulty: "easy",
      prompt: "Which `[Service]` directive makes systemd restart a crashed service?",
      options: ["Restart=on-failure", "WantedBy=multi-user.target", "After=network.target", "Type=oneshot"],
      answer: 0,
      explanation: "`Restart=on-failure` restarts after non-zero exit, unclean signal or timeout. `WantedBy` controls boot-time enabling.",
    },
    {
      id: "q-zombie",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "`kill -9` on a zombie process removes it from the process table.",
      answer: false,
      explanation: "A zombie is already dead; there is nothing to kill. Only its parent calling wait() (or the parent dying, so PID 1 reaps it) removes it.",
    },
    {
      id: "q-owner-pkg",
      format: "single",
      category: "completion",
      difficulty: "medium",
      prompt: "On Ubuntu, which command tells you which package installed `/usr/bin/dig`?",
      options: ["dpkg -S /usr/bin/dig", "apt install dig", "rpm -qf /usr/bin/dig", "which dig"],
      answer: 0,
      optionNotes: [null, "That tries to install a package named dig.", "That is the RPM equivalent on RHEL/Fedora.", "`which` only prints the path."],
      explanation: "`dpkg -S` searches installed package file lists (the answer is `bind9-dnsutils`).",
    },
  ],

  recap: [
    "Processes are created by fork + exec and form a tree rooted at PID 1.",
    "Zombies are exited children not yet reaped; fix the parent.",
    "SIGTERM asks politely, SIGKILL cannot be caught; exit status 128+N means killed by signal N.",
    "systemd units define how services run, restart and start at boot; journald stores their logs.",
    "apt/dnf install signed packages and resolve dependencies; use drop-ins and pins instead of editing vendor files.",
  ],

  flashcards: [
    { id: "fc-sigterm", kind: "definition", front: "Default signal sent by `kill` and `systemctl stop`?", back: "SIGTERM (15), which can be caught for graceful shutdown." },
    { id: "fc-137", kind: "concept", front: "Exit status 137?", back: "128 + 9: killed by SIGKILL (often OOM or a stop timeout)." },
    { id: "fc-enable", kind: "syntax", front: "Start a service now and at every boot?", back: "`systemctl enable --now NAME`" },
    { id: "fc-d-state", kind: "concept", front: "What does STAT `D` mean?", back: "Uninterruptible sleep, usually waiting on disk or network filesystem I/O; counts toward load average." },
    { id: "fc-pid1", kind: "interview", front: "Why can PID 1 ignore SIGTERM?", back: "The kernel does not apply default actions to PID 1; it must install a handler explicitly." },
  ],

  references: [
    { label: "man 7 signal", url: "https://man7.org/linux/man-pages/man7/signal.7.html" },
    { label: "systemd.service documentation", url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html" },
    { label: "journalctl documentation", url: "https://www.freedesktop.org/software/systemd/man/latest/journalctl.html" },
    { label: "Debian: apt user guide", url: "https://www.debian.org/doc/manuals/debian-reference/ch02.en.html" },
  ],
};

const linuxFundamentals: Module = {
  slug: "linux-fundamentals",
  title: "Linux Fundamentals",
  level: "beginner",
  introduction: `Almost every server, container and CI runner you will operate runs Linux. This module covers the parts you touch every day: where files live, who may access them, how processes start and stop, how systemd keeps services running, and how software is installed and patched.`,
  objectives: [
    "Navigate the Linux filesystem and find configuration and logs",
    "Manage users, groups, ownership and permissions safely",
    "Inspect processes, send the right signals and diagnose zombies and load",
    "Run and debug services with systemd and journald",
    "Install and maintain software with apt and dnf",
  ],
  lessons: [filesystemUsersPermissions, processesSystemdPackages],
  quiz: [
    {
      id: "m1-chmod",
      format: "single",
      category: "output",
      difficulty: "easy",
      prompt: "After `chmod 750 run.sh`, what does `ls -l` show for the mode?",
      options: ["-rwxr-x---", "-rwxr-xr-x", "-rw-r-----", "-rwx---r-x"],
      answer: 0,
      explanation: "7 = rwx, 5 = r-x, 0 = ---.",
    },
    {
      id: "m1-graceful",
      format: "single",
      category: "scenario",
      difficulty: "medium",
      prompt: "Each deploy of your service takes exactly 90 seconds longer than expected during the stop phase. What is the likely cause?",
      options: ["The disk is slow", "The process ignores SIGTERM, so systemd waits TimeoutStopSec (90 s default) before SIGKILL", "systemd is reloading units", "The package manager is upgrading"],
      answer: 1,
      explanation: "90 seconds is systemd's default stop timeout. Handle SIGTERM to exit promptly.",
    },
    {
      id: "m1-logs",
      format: "text",
      category: "completion",
      difficulty: "easy",
      prompt: "Complete the command to follow the logs of the `nginx` unit: `journalctl __ nginx -f`",
      accepted: ["-u", "--unit"],
      explanation: "`-u`/`--unit` filters the journal by systemd unit.",
    },
    {
      id: "m1-delete",
      format: "single",
      category: "concept",
      difficulty: "medium",
      prompt: "Which permission do you need to delete a file?",
      options: ["Write on the file", "Write (and execute) on the containing directory", "Execute on the file", "Read on the file"],
      answer: 1,
      explanation: "Deleting removes a directory entry, so it is governed by the directory's permissions (and the sticky bit, if set).",
    },
    {
      id: "m1-service-user",
      format: "boolean",
      category: "concept",
      difficulty: "easy",
      prompt: "Running an internet-facing service as root is acceptable if the firewall is configured.",
      answer: false,
      explanation: "A compromised root process owns the machine. Use a dedicated unprivileged user and capabilities such as CAP_NET_BIND_SERVICE for low ports.",
    },
  ],
  assignment: {
    title: "Deploy a service the Linux way",
    brief: "On a Linux VM (or a container with systemd), install Node.js from the distribution packages, deploy a small HTTP server as a hardened systemd service under its own user, and verify logging, restarts and graceful shutdown.",
    requirements: [
      "Create a system user and an application directory with least-privilege permissions",
      "Install the runtime with apt or dnf and record the installed version",
      "Write a systemd unit with Restart=on-failure, User=, and at least three hardening directives",
      "Implement a SIGTERM handler that logs a message and exits within 5 seconds",
    ],
    acceptanceCriteria: [
      "`systemctl status` shows the service active and enabled",
      "Killing the main process with SIGKILL results in an automatic restart visible in the journal",
      "`systemctl stop` completes in under 5 seconds and the journal shows the shutdown message",
      "`systemd-analyze security` reports an exposure level better than UNSAFE",
    ],
    stretchGoals: ["Add a systemd timer that runs a nightly cleanup job", "Limit memory with MemoryMax= and observe the OOM behaviour"],
  },
  summary: [
    "The FHS tells you where config (/etc), data and logs (/var) and software (/usr) live.",
    "Ownership plus rwx bits, umask and special bits control access; keep services unprivileged.",
    "Processes are created by fork/exec; signals control them; SIGTERM enables graceful shutdown.",
    "systemd supervises services, restarts them and stores their logs in the journal.",
    "Package managers install verified software and its dependencies.",
  ],
};

export default linuxFundamentals;
