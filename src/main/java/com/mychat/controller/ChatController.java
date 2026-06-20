package com.mychat.controller;

import java.security.Principal;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.userdetails.User;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import com.mychat.domain.ChatMessage;
import com.mychat.domain.ChatParticipant;
import com.mychat.domain.ChatRoom;
import com.mychat.domain.ParticipantStatus;
import com.mychat.repository.UserRepository;
import com.mychat.service.ChatService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Controller
@RequiredArgsConstructor
public class ChatController {

    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final ChatService chatService;

    @GetMapping("/")
    public String portal(@AuthenticationPrincipal User user, Model model) {
        userRepository.findByUsername(user.getUsername()).ifPresent(chatUser -> {
            model.addAttribute("nickname", chatUser.getNickname());
            model.addAttribute("username", chatUser.getUsername());
        });
        return "portal";
    }

    @GetMapping("/chat")
    public String index(@AuthenticationPrincipal User user, Model model) {
        userRepository.findByUsername(user.getUsername()).ifPresent(chatUser -> {
            model.addAttribute("nickname", chatUser.getNickname());
            model.addAttribute("username", chatUser.getUsername());
            model.addAttribute("userId", chatUser.getId());

            List<ChatRoom> myRooms = chatUser.getParticipants().stream()
                    .filter(p -> p.getStatus() == ParticipantStatus.JOINED
                              || p.getStatus() == ParticipantStatus.INVITED)
                    .map(ChatParticipant::getChatRoom)
                    .collect(Collectors.toMap(
                            ChatRoom::getId,
                            room -> room,
                            (a, b) -> a,
                            LinkedHashMap::new
                    ))
                    .values()
                    .stream()
                    .collect(Collectors.toList());

            model.addAttribute("rooms", myRooms);
        });

        return "index";
    }

    public void notifyInvite(String targetUsername, String message) {
        log.info("🔔 [WebSocket 알림 시도] 대상: {}, 메시지: {}", targetUsername, message);

        try {
            messagingTemplate.convertAndSendToUser(
                    targetUsername,
                    "/queue/notifications",
                    message
            );
            log.info("✅ [WebSocket 알림 전송 완료] 사용자: {}", targetUsername);
        } catch (Exception e) {
            log.error("❌ [WebSocket 알림 실패] 에러: {}", e.getMessage());
        }
    }

    @MessageMapping("/chat.sendMessage/{roomId}")
    public void sendMessage(
            @DestinationVariable Long roomId,
            ChatMessage message,
            Principal principal
    ) {
        ChatMessage saved = chatService.saveTextMessage(
                roomId,
                principal.getName(),
                message.getContent()
        );

        messagingTemplate.convertAndSend("/topic/room/" + roomId, saved);
    }
}