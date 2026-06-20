package com.mychat.controller;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.security.Principal;
import java.util.UUID;

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import com.mychat.domain.ChatMessage;
import com.mychat.service.ChatService;

import lombok.RequiredArgsConstructor;

@RestController
@RequiredArgsConstructor
@RequestMapping("/chat")
public class ChatFileController {

    private final ChatService chatService;
    private final SimpMessagingTemplate messagingTemplate;

    @PostMapping("/upload")
    public ChatMessage uploadFile(
            @RequestParam("roomId") Long roomId,
            @RequestParam("file") MultipartFile file,
            Principal principal
    ) throws IOException {

        String uploadDir = System.getProperty("user.dir") + "/uploads";
        Path uploadPath = Paths.get(uploadDir);

        if (!Files.exists(uploadPath)) {
            Files.createDirectories(uploadPath);
        }

        String originalName = file.getOriginalFilename();
        String savedName = UUID.randomUUID() + "_" + originalName;
        Path savePath = uploadPath.resolve(savedName);
        file.transferTo(savePath.toFile());

        String fileUrl = "/uploads/" + savedName;

        // DB 저장 및 메시지 객체 생성
        ChatMessage saved = chatService.saveFileMessage(
                roomId,
                principal.getName(),
                originalName,
                fileUrl,
                file.getContentType(),
                file.getSize()
        );

        // 💡 핵심: 웹소켓을 통해 해당 방의 모든 인원(나 포함)에게 메시지 발행
        messagingTemplate.convertAndSend("/topic/room/" + roomId, saved);

        return saved;
    }
}